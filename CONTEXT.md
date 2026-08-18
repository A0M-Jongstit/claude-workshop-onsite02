# Parking Booking

Reservation of a fixed set of on-site parking spots for a single office location, plus a public view of which spots are still free on a given day.

## Language

**Booker**:
A person who reserves a parking spot, identified solely by their phone number — there is no account and no password.
_Avoid_: User, Customer, Account, Employee

**Reservation**:
What a Booker makes: one Booker, one Spot, one date, one chosen Time Slot. The unit a person cancels, and the thing a Booking Reference names.
_Avoid_: Booking, Order, Ticket

**Booking Reference**:
The human-readable `PK-XXXX` code a Booker quotes to identify their own Reservation. One Reservation has exactly one Booking Reference, however many Slot Holds it covers.
_Avoid_: Booking ID, Order number, Ticket number

**Slot Hold**:
One Spot occupied on one date for one Atomic Time Slot. The unit availability is decided on: a Spot is free for an Atomic Time Slot when no Slot Hold exists for it. A Reservation owns one Slot Hold, or three if it is a Full Day.
_Avoid_: Booking row, Occupancy, Allocation

**Atomic Time Slot**:
One of the three non-overlapping four-hour periods a day is divided into — morning, afternoon, evening. Two Atomic Time Slots can never conflict with each other.
_Avoid_: Period, Session, Shift

**Full Day**:
A choice a Booker can make that covers all three Atomic Time Slots. It is an option offered to Bookers, never itself an Atomic Time Slot, and never a fourth kind of Slot Hold.
_Avoid_: Full-day slot, All-day time slot

**Spot**:
One physical parking space, named by its Zone letter and a number within that zone (e.g. `A3`).
_Avoid_: Slot, Space, Bay, Place

**Zone**:
A named group of Spots within the site (`A`, `B`, `C`). Purely a grouping for display and navigation; it carries no booking rules of its own.
_Avoid_: Area, Section, Block
