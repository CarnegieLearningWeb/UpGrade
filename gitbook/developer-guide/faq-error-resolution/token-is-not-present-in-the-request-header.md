# Token is not present in the request header

## Problem

`info: [api:middlewares/ErrorHandlerMiddleware]`

`Insert Error in database {"0":{}}`

`info: [api:services/ErrorService] Inserting an error =>`

`{"name":"Error","message":"Provided token is invalid","endPoint":"/api/v6/assign","type":"Invalid token"}`

## Solution

The client API is checking for a signed client token (see [API Authorization](../reference/api-authorization.md)). Either send a valid token from your client, or turn off the **Authorization** toggle on the UpGrade profile page to stop the backend checking client API tokens.

![](../../.gitbook/assets/UpGrade.png)

