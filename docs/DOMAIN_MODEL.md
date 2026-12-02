# Catalogue domain model

## Destinations

`Destination` supports country, region, city, and other destination types. A
destination can have a parent, and child records inherit the country code when
it is omitted. Self-parenting and cyclic hierarchies are rejected. Public
queries include active, non-archived destinations. Active children prevent a
parent from being deactivated or archived. Restore an archived destination
through its lifecycle route so active state and archive timestamp stay
consistent.

Products associate to destinations through `ProductDestination`; existing
packages retain the ordered `PackageDestination` relation. Destination image
rows store external URL and presentation metadata, not uploaded files.

## Suppliers and products

`Provider` is the supplier record. A new supplier starts pending and must be
activated before staff can create products for it or publish its products.
Suspended, pending, and archived suppliers are excluded from the public
catalogue. Supplier contact fields, administrative notes, and supplier costs
are available only in staff responses.

`Product` stores shared catalogue fields, selling amount/currency, provider,
destinations, images, lifecycle status, and a globally unique slug. Exactly
one type-specific record is created for flight, accommodation, or activity
products. Product type is immutable after creation. Draft products are hidden
from public reads. Publishing requires an active supplier, valid type details,
an active destination, and valid nonnegative price/currency fields. Archiving
is soft and does not delete references.

Public catalogue queries support type, destination, search, price bounds,
currency, package duration, featured state, sorting, and pagination. Price
filters and sorting operate on exact `BIGINT` values. A currency is required
when sorting by price.

## Trip packages

`TravelPackage` holds package-specific duration and included/excluded services.
`ItineraryDay` rows have unique day numbers within a package. A
`PackageComponent` belongs to one package and may refer to a day from that same
package; a composite database foreign key enforces the package/day match.
Component ordering is explicit. Components marked included have no separate
selling amount; separately priced components carry their own amount and
currency. Supplier costs are separate from customer-facing component prices.

Historical `OrderItem` snapshots are separate from the mutable catalogue.
Existing database triggers protect purchased snapshot and monetary fields.

## Images and API privacy

Product and destination images store URLs, captions/alt text, ordering, and a
primary-image flag. The API accepts external HTTP(S) URLs and rejects local
addresses and credentials in URLs. It does not download, proxy, or upload image
content. Database partial unique indexes allow at most one primary image per
owner.

Public product and package responses omit supplier identity, supplier cost,
administrative notes, and private provider contacts. API monetary integer
fields are decimal JSON strings; see [`DATABASE.md`](DATABASE.md).

## Lifecycle summary

| Record      | Initial state           | Public visibility                                        | Removal                                                    |
| ----------- | ----------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| Destination | Active unless specified | Active and not archived                                  | Deactivate or archive; active children block either action |
| Supplier    | Pending                 | Active and not archived                                  | Suspend or archive                                         |
| Product     | Draft                   | Published, not archived, active supplier and destination | Unpublish or archive                                       |

No catalogue endpoint hard-deletes products, suppliers, or destinations.
