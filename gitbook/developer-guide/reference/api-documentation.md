---
description: Swagger API details
---

# API

The operations below cover the v6 client API. You can [download the full specification](../../.gitbook/assets/upgrade-api-6.8-spec.json) as a snapshot of the swagger.json file at the time of this release (backend `6.8.0`).\
\
You can also view the 'live' swagger API documentation details for your hosted backend environment by adding `/swagger` to your backend hostUrl link.

All paths below are relative to `/api` (for example, `POST /api/v6/init`). Every v6 call must send a `User-Id` header identifying the experiment user, and, when client authentication is turned on, an `Authorization: Bearer <jwt>` header. See [API Authorization](api-authorization.md) for how to sign the token and for the other optional headers.

{% openapi-operation spec="upgrade-api-6-8" path="/v6/init" method="post" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/groupmembership" method="patch" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/workinggroup" method="patch" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/mark" method="post" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/assign" method="post" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/log" method="post" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/featureflag" method="post" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/useraliases" method="patch" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}

{% openapi-operation spec="upgrade-api-6-8" path="/v6/reward" method="post" %}
[OpenAPI upgrade-api-6-8](https://raw.githubusercontent.com/CarnegieLearningWeb/UpGrade/test/6-8-gitbook/gitbook/.gitbook/assets/upgrade-api-6.8-spec.json)
{% endopenapi-operation %}
