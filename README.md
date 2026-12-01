<p align="center">
  <a href="https://commercetools.com/">
    <img alt="commercetools logo" src="https://unpkg.com/@commercetools-frontend/assets/logos/commercetools_primary-logo_horizontal_RGB.png">
  </a>
  <b>Custom Application starter template</b>
</p>

A starter template to [develop Custom Applications](https://docs.commercetools.com/merchant-center-customizations/custom-applications) for the Merchant Center.

Access to Dabus Jobs is controlled by its own View or Manage permission. Grant
that permission only to the appropriate Merchant Center teams; it does not
automatically require the separate Orders permission. The service must also
enforce this permission on the verified forwarded session.

## Webhook Playground

The Webhook Playground requires the Dabus Jobs **Manage** permission. Send
forwards the JSON body through the Merchant Center proxy to
`POST /service/api/dabus/simulate-webhook`; the service checks the session and
permission. This performs a real update to the specified order, not a dry run.
Only `pending`, `processing`, `complete` and `canceled` map to order states;
the other listed statuses leave the order unchanged. Tracking numbers are
accepted in the payload but are not applied to the order. The webhook secret
is never sent to the browser.

Webhook history is stored only in this browser's local storage, separately per
project, and limited to the latest 200 responses. It is not shared with other
users or devices; clearing browser storage also removes the history. Order
links require access to Orders in the Merchant Center.

# Installing the template

Read the [Getting started](https://docs.commercetools.com/merchant-center-customizations/custom-applications) documentation for more information.

# Developing the Custom Application

Learn more about [developing a Custom Application](https://docs.commercetools.com/merchant-center-customizations/development) and [how to use the CLI](https://docs.commercetools.com/merchant-center-customizations/api-reference/cli).
