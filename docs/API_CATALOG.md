# API catalogue

All routes below are prefixed with `/api/v1`. Admin routes require a bearer
access token plus the listed permission. Public routes need no login. Request
DTOs reject unknown fields. IDs are UUIDs; monetary integer values are decimal
strings in JSON and use explicit currency codes. For Toman, use `TOM`, where one
integer is one whole Toman. See [`DATABASE.md`](DATABASE.md).

Paginated list responses use `{ data, pagination }`, where `pagination`
contains `page`, `pageSize`, `total`, and `pageCount`. Pagination defaults to
page 1 and page size 20; maximum page size is 100. Validation errors are HTTP
400, unauthenticated admin requests are 401, missing permission is 403, missing
resources are 404, and state/uniqueness conflicts are 409.

## Public destinations

| Method and path                    | Description                                 | Query                                                           |
| ---------------------------------- | ------------------------------------------- | --------------------------------------------------------------- |
| `GET /destinations`                | Browse active destinations                  | `page`, `pageSize`, `search`, `type`, `countryCode`, `parentId` |
| `GET /destinations/featured`       | Browse featured active destinations         | `page`, `pageSize`, `search`, `type`, `countryCode`, `parentId` |
| `GET /destinations/:slug`          | Destination details and image metadata      | —                                                               |
| `GET /destinations/:slug/products` | Published products at an active destination | Product filters below                                           |

## Public products

| Method and path          | Description                                    | Query                                                                                                                                                      |
| ------------------------ | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /products`          | Browse published products                      | `page`, `pageSize`, `search`, `type`, `destinationId`, `minPrice`, `maxPrice`, `currencyCode`, `minDurationDays`, `maxDurationDays`, `sortBy`, `sortOrder` |
| `GET /products/featured` | Browse featured published products             | Same filters                                                                                                                                               |
| `GET /products/:slug`    | Product detail and public package/type details | —                                                                                                                                                          |

`sortBy` accepts `createdAt`, `title`, or `price`; `sortOrder` accepts `asc` or
`desc`. Price sort requires `currencyCode`. Price bounds are exact integer
strings; `minDurationDays` and `maxDurationDays` apply to trip packages. Public
responses omit provider identity, supplier costs, administrative notes, and
private contacts.

## Admin destinations

Permission names: `destinations.read` for reads and `destinations.manage` for
mutations.

| Method and path                                  | Description                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| `POST /admin/destinations`                       | Create destination                                                |
| `GET /admin/destinations`                        | Paginated staff list; supports search/type/active/archive filters |
| `GET /admin/destinations/:id`                    | Staff detail                                                      |
| `PATCH /admin/destinations/:id`                  | Update destination fields and hierarchy                           |
| `PATCH /admin/destinations/:id/status`           | `ACTIVATE`, `DEACTIVATE`, or `ARCHIVE`                            |
| `POST /admin/destinations/:id/images`            | Add external image metadata                                       |
| `PATCH /admin/destinations/:id/images/reorder`   | Set image order                                                   |
| `PATCH /admin/destinations/:id/images/:imageId`  | Update image metadata                                             |
| `DELETE /admin/destinations/:id/images/:imageId` | Delete image metadata                                             |

## Admin suppliers

Permission names: `suppliers.read` for reads and `suppliers.manage` for
mutations. Contact and administrative fields are private staff data.

| Method and path                     | Description                                              |
| ----------------------------------- | -------------------------------------------------------- |
| `POST /admin/suppliers`             | Create pending supplier                                  |
| `GET /admin/suppliers`              | Paginated supplier list                                  |
| `GET /admin/suppliers/:id`          | Supplier detail including private staff fields           |
| `PATCH /admin/suppliers/:id`        | Update supplier and contact fields                       |
| `PATCH /admin/suppliers/:id/status` | `ACTIVATE`, `SUSPEND`, `ARCHIVE`, or `RETURN_TO_PENDING` |

## Admin products and package content

`products.read` grants staff reads; `products.manage` grants draft, content,
image, itinerary, and component changes; `products.publish` grants publish and
unpublish; `products.archive` grants archive.

| Method and path                                                     | Description                                                                |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| `POST /admin/products`                                              | Create a draft product with type details                                   |
| `GET /admin/products`                                               | Paginated staff list, including drafts; supports `status` and `providerId` |
| `GET /admin/products/:id`                                           | Staff detail including supplier cost fields                                |
| `PATCH /admin/products/:id`                                         | Update shared product content and price; type is immutable                 |
| `POST /admin/products/:id/publish`                                  | Validate and publish (HTTP 200)                                            |
| `POST /admin/products/:id/unpublish`                                | Return to draft (HTTP 200)                                                 |
| `POST /admin/products/:id/archive`                                  | Soft archive (HTTP 200)                                                    |
| `POST /admin/products/:id/images`                                   | Add external image metadata                                                |
| `PATCH /admin/products/:id/images/reorder`                          | Set image order                                                            |
| `PATCH /admin/products/:id/images/:imageId`                         | Update image metadata                                                      |
| `DELETE /admin/products/:id/images/:imageId`                        | Delete image metadata                                                      |
| `GET /admin/products/:productId/package/components`                 | List package components                                                    |
| `POST /admin/products/:productId/package/components`                | Add package component                                                      |
| `PATCH /admin/products/:productId/package/components/reorder`       | Set component order                                                        |
| `PATCH /admin/products/:productId/package/components/:componentId`  | Update component                                                           |
| `DELETE /admin/products/:productId/package/components/:componentId` | Remove component                                                           |
| `GET /admin/products/:productId/package/itinerary`                  | List itinerary days                                                        |
| `POST /admin/products/:productId/package/itinerary`                 | Add next itinerary day                                                     |
| `PATCH /admin/products/:productId/package/itinerary/reorder`        | Set day order                                                              |
| `PATCH /admin/products/:productId/package/itinerary/:dayId`         | Update day                                                                 |
| `DELETE /admin/products/:productId/package/itinerary/:dayId`        | Delete day; components assigned to it become unassigned                    |

Product and destination image routes manage metadata only; no binary upload
route exists. See the Swagger document for request DTO field-level schemas and
the authentication routes in [`AUTHENTICATION.md`](AUTHENTICATION.md).
