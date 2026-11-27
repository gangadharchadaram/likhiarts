# WhatsApp order notifications

Order notifications are sent by Firebase Functions through the WhatsApp Cloud API, only when the customer checks the optional WhatsApp updates consent box at checkout.

The customer-facing message template must be created and approved in WhatsApp Manager with this body (four text parameters):

`Hi {{1}}, your Likki Arts order {{2}} is now {{3}}. Order total: {{4}}. We'll keep you updated.`

Configure the function with:

- Secret `WHATSAPP_ACCESS_TOKEN`: a permanent/system-user token with `whatsapp_business_messaging` permission.
- String `WHATSAPP_PHONE_NUMBER_ID`: the sending business phone number ID.
- String `WHATSAPP_ORDER_TEMPLATE`: the exact approved template name.
- String `WHATSAPP_TEMPLATE_LANGUAGE`: the approved language code, such as `en`.

Set the token with `firebase functions:secrets:set WHATSAPP_ACCESS_TOKEN`, then deploy from the project root with `firebase deploy --only functions`. The Firebase CLI prompts for the string parameters if they are not configured.

Triggers send one template message when an opted-in order is placed, confirmed, completed, or dispatched. Order status changes outside this set do not trigger messages.
