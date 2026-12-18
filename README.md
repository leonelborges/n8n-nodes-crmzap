# n8n-nodes-crmzap

This is an n8n community node. It lets you use [CRM Zap](https://crmzap.com.br/integracoes/) in your n8n workflows.

CRM Zap is a Brazilian CRM with a shared WhatsApp inbox, a sales pipeline, a visual flow builder and AI agents.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) · [Operations](#operations) · [Credentials](#credentials) · [Usage](#usage) · [Troubleshooting](#troubleshooting) · [Compatibility](#compatibility) · [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation and use the package name `n8n-nodes-crmzap`.

## Operations

### CRM Zap

| Resource | Operation | Connection type |
| --- | --- | --- |
| Message | Send Text | QR code and official WhatsApp API |
| Message | Send File | QR code and official WhatsApp API |
| Message | Send Image From URL | QR code only. The conversation is closed after sending |
| Template | Send | Official WhatsApp API only |
| Template | Get Many | Official WhatsApp API only |
| Phone Number | Check | Uses the default QR code connection of the company |

### CRM Zap Trigger

Starts a workflow when an order is created, confirmed, in preparation, shipped, delivered, updated, cancelled or deleted.

## Credentials

You need a CRM Zap account whose plan includes the API.

1. In CRM Zap, open the connection you want to send from and set a token on it.
2. Open the API page in CRM Zap and copy the address shown there, without `/api/messages/send`.
3. In n8n, create a **CRM Zap API** credential and fill in:
   - **Base URL**: the address from step 2, for example `https://api.example.com`
   - **Connection Token**: the token from step 1
   - **Webhook Secret**: only for the trigger, see below

Requests are authenticated with the header `Authorization: Bearer <token>`. Messages are always sent from the connection that owns the token.

## Usage

### Send a message

Phone numbers need the country and area code, for example `5511999998888`. Spaces and symbols are removed for you.

With the official WhatsApp API, free text works only within 24 hours of the customer's last message. Outside that window, use **Template > Send**.

### Receive order events

CRM Zap has no API to register webhooks, so you create them by hand. The catalog feature must be active in your plan.

1. Add the **CRM Zap Trigger** node, choose the events and copy the production URL.
2. In CRM Zap, open **Webhooks** and create one webhook for each event, all with that URL.
3. Optional: set the same secret on every webhook, save it as **Webhook Secret** in the credential and turn on **Verify Signature**. Calls without a valid signature get a 401 response.
4. Activate the workflow.

When an order changes status, CRM Zap sends both the event of that status and `order.updated`. Choose only one of them to avoid running the workflow twice.

### Example workflow

[`examples/order-shipped-message.json`](examples/order-shipped-message.json) tells the customer on WhatsApp when the order is shipped. Import it in n8n and select your credential.

## Troubleshooting

- **`DEPTH_ZERO_SELF_SIGNED_CERT` in the credential test**: your n8n server reached an address that answers with a self-signed certificate. This is common when n8n and CRM Zap are in the same local network and a hosts file or local DNS skips the reverse proxy. Point the API hostname to the proxy that holds the valid certificate.
- **"CRM Zap does not recognize this Connection Token"**: copy the token again from the WhatsApp connection. If you changed it in CRM Zap, update the credential too.
- **"This address is not a CRM Zap API"**: check that the Base URL is the API address, without `/api/messages/send`.

## Compatibility

Tested with n8n 1.123.110 and 2.49.9.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [CRM Zap integrations](https://crmzap.com.br/integracoes/)

## License

[MIT](LICENSE)
