# User not found. Authorization error

## Problem

`User not found. Authorization error`

## **Solution**

The email address you signed in with has no user record in UpGrade. Either:

* add your email to `ADMIN_USERS` in the backend `.env` (for example `ADMIN_USERS=you@yourcompany.com:admin`) and restart the backend, which creates or updates the listed users at startup, or
* for local development only, set `GOOGLE_AUTH_TOKEN_REQUIRED=false` in the backend `.env` and restart. The UI then signs you in as a "Dev User" admin account without Google.
