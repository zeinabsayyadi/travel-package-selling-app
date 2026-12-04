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
| Booking     | Pending                 | Owner sees safe progress only                            | Retained with its status audit history                     |

No catalogue endpoint hard-deletes products, suppliers, or destinations.

## Booking and supplier coordination

Each supported checked-out order item creates one pending booking for each
distinct supplier represented in its immutable snapshot. Trip-package
components with no explicit supplier are coordinated through the package's
primary supplier. Flight bookings use the flight product's supplier.
Flight, accommodation, and activity bookings use their product's supplier.

Supplier bookings progress independently. Staff may move a pending booking to
supplier-contacted, rejected, cancelled, or failed; a supplier-contacted
booking may be explicitly confirmed, rejected, cancelled, or failed. Confirmed
bookings may be cancelled, and failed bookings may be returned to pending for
an explicit retry. Rejected and cancelled bookings are terminal. Each mutation
records the authenticated staff actor and timestamp in `BookingEvent`.

For checkout orders, supplier bookings are materialized only after the payment
has been verified server-side and the order is confirmed. Supplier coordination
never changes payment or order state; staff must review those states separately.
Customer booking responses group supplier fulfilment rows by purchased order
item and omit supplier identity/contact data, private notes, supplier
references, and administrative audit metadata.

## Order operations and cancellation requests

Order status is independent from payment and booking status. Staff may move
`PENDING` orders to `CONFIRMED` or (after an approved cancellation request)
`CANCELLED`; `CONFIRMED` orders may move to `CANCELLED` or `COMPLETED`.
Completion requires at least one booking for every order item and every such
booking to be `CONFIRMED` or `COMPLETED`. `CANCELLED` and `COMPLETED` are
terminal. Every status change records its previous/new status, actor, and
timestamp in `OrderEvent`; order changes never mark payments paid or mutate
booking states.

Customers may request cancellation for their own `PENDING` or `CONFIRMED`
order. There may be one pending request per order; a rejected request may be
resubmitted, but an approved one may not. Staff explicitly approve or reject
each request, with a required reason and decision actor/time. Approval does not
change the order, cancel supplier reservations, or issue a refund. Cancellation
request and order audit records are retained. Internal order notes are stored
as `NOTE_ADDED` order events and returned only from staff endpoints protected
by the notes permission; customer responses omit all order events and decision
metadata.
