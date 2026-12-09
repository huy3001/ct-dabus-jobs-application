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
permission. Updating an Order performs a commercetools order update; Category,
Company, Customer and Product updates perform real writes in Dabus. All Create
commands create commercetools resources. Imported orders contain one summary
custom line item for the total, not actual purchased items. These are not dry
runs. Only `pending`, `processing`,
`complete` and `canceled` map to commercetools order states; other order
statuses leave the order unchanged. Create and Order update query parameters are not
supported. The webhook secret is never sent to the browser. The Manage
permission therefore grants access to these operations.

Attribute creation adds a definition to the configured Product Type (or the
first available one). Inventory Sources create supply Channels; Inventory
Entries require the referenced Channel to exist. The new Update commands
forward to Dabus rather than updating commercetools directly.

Webhook history is stored only in this browser's local storage, separately per
project, and limited to the latest 200 attempts. Network errors are saved
without an HTTP status. It is not shared with other
users or devices; clearing browser storage also removes the history. Identifiers
may include customer email addresses, so use a trusted browser and clear history
when appropriate. Resource links require access to those Merchant Center areas.

# Installing the template

Read the [Getting started](https://docs.commercetools.com/merchant-center-customizations/custom-applications) documentation for more information.

# Developing the Custom Application

Learn more about [developing a Custom Application](https://docs.commercetools.com/merchant-center-customizations/development) and [how to use the CLI](https://docs.commercetools.com/merchant-center-customizations/api-reference/cli).
