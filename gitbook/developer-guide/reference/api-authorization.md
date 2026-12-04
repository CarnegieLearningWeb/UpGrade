---
description: Technical overview of setting up JWT-based auth for UpGrade endpoints
---

# API Authorization

The UpGrade API has two kinds of endpoint authorization:

1. [Client SDK endpoint authorization](api-authorization.md#client-sdk-endpoint-authorization): system-to-system communication on the `/api/v6/*` client endpoints, typically through the TypeScript/JS or Java client libraries. Requests carry a JWT signed with the environment's `CLIENT_API_SECRET`.
2. [Google-credential admin authorization](api-authorization.md#google-credential-admin-authorization): all other (UI/admin) endpoints. Requests carry a Google credential obtained through the UpGrade UI's [Google Identity Services](https://developers.google.com/identity/gsi/web/guides/overview) login, or a Google service-account access token.

## Client SDK endpoint authorization

Client applications report user interactions to UpGrade through the client SDK endpoints (such as `init`, `assign` and `mark`), usually via a client library.

### Request headers

Every `/api/v6/*` request goes through the same middleware, which reads these headers:

| Header           | Required                       | Purpose                                                                                                                                                                                                                     |
| ---------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User-Id`        | Yes                            | The experiment user making the call. Missing → `400` (`Missing `User-Id` header`). Unknown user → `404`, except on `/v6/init` (which creates the user) and on `/v6/featureflag` in ephemeral mode (`includeStoredUserGroups: false`). |
| `Authorization`  | Only when client auth is on    | `Bearer <signed JWT>`. The `Bearer ` prefix is optional; the server strips it if present.                                                                                                                                   |
| `Session-Id`     | No                             | Client session id, attached to server logs.                                                                                                                                                                                 |
| `Client-Context` | No                             | The app context the client was created with, attached to logs and monitoring.                                                                                                                                               |
| `Client-Version` | No                             | Client library version, attached to logs and monitoring.                                                                                                                                                                    |

The TypeScript/JS client library sends all of these automatically.

### Generating a valid token

To sign a token, the client needs the environment's `CLIENT_API_SECRET` and `CLIENT_API_KEY` values. The token must be signed with `CLIENT_API_SECRET` (for example HS256, the `jsonwebtoken` default), and its payload (ignoring `iat`/`exp`) must be exactly `{ "APIKey": <CLIENT_API_KEY> }`. For example:

```javascript
import jwt from 'jsonwebtoken';
import client from 'upgrade_client_lib/dist/node/index.js';

const { UpgradeClient } = client;
const APIKey = 'key'; // CLIENT_API_KEY
const secret = 'secret'; // CLIENT_API_SECRET
const userId = 'asdfTest';
const host = 'http://localhost:3030';
const context = 'assign-prog';

const main = async () => {
  const payload = { APIKey };
  const token = jwt.sign(payload, secret);

  const upgradeClient = new UpgradeClient(userId, host, context, { token });

  try {
    const response = await upgradeClient.init();
    console.log('--> Payload <--');
    console.log(payload);
    console.log('--> Signed Token <--');
    console.log(token);
    console.log('--> UpGrade response <--');
    console.log(response);
  } catch (error) {
    console.log(error);
  }
};

main();
```

### Passing the token to UpGrade

With a direct API call or cURL, send the token in the `Authorization` header:

```bash
--header 'Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJBUElLZXkiOiJrZXkiLCJpYXQiOjE3MDg0NTE5Nzl9.yMdjPsmn1GC87_e-LBECVX-nQw5ELzdUdwAm_y_K4Gg'
```

With the TypeScript or Java client library, pass the signed token to the constructor:

```typescript
// TypeScript and JavaScript
const upgradeClient = new UpgradeClient(userId, host, context, { token });
```

```java
// Java. `authToken` is required; it can be an empty string when auth is off.
public ExperimentClient(String userId, String context, String authToken, String sessionId, String baseUrl, Map<String, Object> properties)
public ExperimentClient(String userId, String context, String authToken, String baseUrl, Map<String, Object> properties)
```

### Enabling / disabling client SDK authentication

Once your client calls send valid tokens, you can turn on client auth. It is controlled by the `toCheckAuth` setting stored in the `setting` database table, not by an environment variable.

{% hint style="info" %}
This is not the same as the `GOOGLE_AUTH_TOKEN_REQUIRED` env var, which controls the admin/UI endpoints (see [below](api-authorization.md#google-credential-admin-authorization)).
{% endhint %}

1. Use the admin toggle in the UpGrade UI.

{% hint style="warning" %}
This may not be safe in a multi-tenant environment, because it is a global setting for all users. This feature may be removed for that reason in the future.
{% endhint %}

![](<../../.gitbook/assets/image (26).png>)

2. Send an authenticated admin request to `POST /api/setting` (it also accepts an optional `toFilterMetric` boolean):

```json
{
  "toCheckAuth": true
}
```

3. Directly modify the `toCheckAuth` boolean in the `setting` table.

### Verify

To check your setup, turn client auth on with one of the methods above. [Using the TypeScript snippet above](api-authorization.md#generating-a-valid-token), send a request to the `init` endpoint (no experiments need to be running). On success you get your user data back. On failure you get a `401` error. The response body has the shape `{ name, message, endPoint, errorCode, type, request }`:

```json
// No Authorization header was sent
{
  "name": "Error",
  "message": "Token is not present in request header from client",
  "endPoint": "/api/v6/init",
  "errorCode": 401,
  "type": "Token is not present in request"
}

// The header was sent but the token is invalid (wrong secret, expired, or wrong payload)
{
  "name": "JsonWebTokenError",
  "message": "invalid signature",
  "endPoint": "/api/v6/init",
  "errorCode": 401,
  "type": "Invalid token"
}
```

## Google-credential admin authorization

All other endpoints (the UI and admin APIs) are authorized with Google credentials.

### How admin tokens are validated

These tokens have nothing to do with `CLIENT_API_SECRET`/`CLIENT_API_KEY`. When a user signs in to the UpGrade UI with Google (using your instance's `GOOGLE_CLIENT_ID`), the UI sends the resulting Google ID token as `Authorization: Bearer <token>` on every request. The backend:

1. Verifies the token as a Google ID token whose audience is one of `GOOGLE_CLIENT_ID`, or, failing that, as a Google access token issued to one of `GOOGLE_SERVICE_ACCOUNT_ID`.
2. If `DOMAIN_NAME` is set, rejects users whose Google hosted domain doesn't match.
3. Looks up the user by email in UpGrade's `user` table. Users who sign in through the UI for the first time are created with the default (reader) role; an admin can change roles later. Users listed in `ADMIN_USERS` are created as admins at backend startup.

A developer can also use this token directly as a Bearer token for admin API calls.

### Enabling admin auth

Set `GOOGLE_AUTH_TOKEN_REQUIRED=true` once Google sign-in works for your instance. Requests to admin endpoints without a valid Google credential then get a `401` error.

When `GOOGLE_AUTH_TOKEN_REQUIRED=false` (the default in `.env.example`), the UI skips Google sign-in and logs you in as a seeded development admin user, and admin requests without a valid token are attributed to the system user. Use this only for local development.
