<div align="center">

# BusGo · Intercity coach booking

**Compare departures, hold seats together and print individual tickets.**

[![Quick start](https://img.shields.io/badge/Quick_start-2563EB?style=for-the-badge)](#quick-start)
[![Explore Java](https://img.shields.io/badge/Explore_Java-10233F?style=for-the-badge&logo=openjdk)](bus/)
[![Schema](https://img.shields.io/badge/SQL_schema-00796B?style=for-the-badge)](schema.sql)
[![Download](https://img.shields.io/badge/Download_ZIP-334155?style=for-the-badge)](https://github.com/Suryaakhilp18/Bus-Ticket-Booking-System/archive/refs/heads/main.zip)
[![Report issue](https://img.shields.io/badge/Report_issue-374151?style=for-the-badge&logo=github)](https://github.com/Suryaakhilp18/Bus-Ticket-Booking-System/issues/new)

![BusGo coach on a mountain highway](web/hero.png)

![Java](https://img.shields.io/badge/Java-17%2B-ED8B00?logo=openjdk)
![JDBC](https://img.shields.io/badge/JDBC-HSQLDB-00695C)
![Node](https://img.shields.io/badge/Node.js-22%2B-317A3B?logo=nodedotjs)
![HTML](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS](https://img.shields.io/badge/CSS-2563EB?logo=css)
![JavaScript](https://img.shields.io/badge/JavaScript-171717?logo=javascript)
![Docker](https://img.shields.io/badge/Docker-136CDF?logo=docker&logoColor=white)

[Features](#what-to-try) · [Architecture](#tech-stack) · [Seat allocation](#seat-allocation-flowchart) · [SQL](#sql-queries) · [Tests](#verification)

</div>

## Quick start

On Windows, install JDK 17+ and Node.js 22+ and place [hsqldb.jar](https://hsqldb.org/) beside run.cmd. Start **Open-BusGo.cmd** or run the following commands.

```powershell
git clone https://github.com/Suryaakhilp18/Bus-Ticket-Booking-System.git
cd Bus-Ticket-Booking-System
# Place hsqldb.jar in this directory before launching
.\run.cmd web
```

Open [BusGo locally](http://127.0.0.1:8787/). Use **demo@busgo.in** and **BusGo123** or create a test account. Local database files stay in data/ and are excluded from Git.

## What to try

| Control | Behaviour |
|---|---|
| One way / Round trip | Set cities, outbound date and optional return day. Confirm each direction separately. |
| Passengers | Select 1–6 adults and see updated group fares. |
| Routes / Recent searches | Browse the daily schedule or repeat a search from this session. |
| Compare / Sort | Compare capacity, price and duration. Filter by departure time. |
| Lower / Upper deck | Hold seats for five minutes, enter names and review the total. |
| My Bookings | View PNRs, print tickets and release seats before departure. |
| Track Bus | Read the timetable countdown. There is no GPS feed. |
| Profile / Theme | Sign out, check trip counts and switch colour modes. |
| Dispatch | Manage daily services, pause sales and inspect bookings locally. |

## Tech stack

| Layer | Responsibility |
|---|---|
| [Java](bus/WebDesk.java) and [JDBC](bus/BookingDesk.java) | Authenticate members, validate seat holds, commit groups and roll back conflicts. |
| [HSQLDB](schema.sql) | Enforce a unique active booking per seat, route and date. |
| [Node.js](server.js) | Serve HTTP, maintain session cookies and connect to Java through standard streams. |
| [Browser](web/app.js) and [CSS](web/style.css) | Eleven responsive pages, automatic seat refresh, light and dark themes. |

## Container demo

The [Dockerfile](Dockerfile) builds Java and runs its checks before starting the HTTP service. The container uses a fresh in-memory HSQLDB database, isolated guest sessions and no public dispatch account. Data may reset with server instances. Use fictional information only. For persistent local bookings use the Windows launcher.

```sh
docker build -t busgo .
docker run --rm -p 8787:80 busgo
```

## Cornerstone project 7


## Objective

Let a booking clerk view available seats, issue a numbered ticket and cancel it. Prevent two passengers from holding the same seat on one departure. Retain cancelled tickets so an old ticket number can never release a new passenger's seat.

## BusGo website

Double-click **Open-BusGo.cmd** on Windows. Keep its terminal open. Alternatively run **.\run.cmd web** in PowerShell and open http://127.0.0.1:8787/ in your browser. Use Ctrl+C to stop the website before running the console. Opening HTML files directly will not start the application.

Requires Node.js 22 or 24 on PATH, a JDK (tested with 25) and HSQLDB 2.7.1. The launcher checks for hsqldb.jar in the project folder first, then the SQLcl installation on this PC. For another PC, obtain the driver from https://hsqldb.org/ and put hsqldb.jar alongside run.cmd. No npm packages are needed. Start with a fresh folder when transferring the source. The older undated database schema is incompatible. 

### Upgrade and walkthrough

If an older version is still running, stop its terminal with Ctrl+C before launching once. Keep the data directory when upgrading. The web process creates members and coaches alongside the existing dated bookings, adds the Sundown departure and imports missing accounts from data/users.json without overwriting existing database accounts. Do not run two processes against the same embedded database.

| Access | Email | Password |
|---|---|---|
| Passenger | demo@busgo.in | BusGo123 |
| Dispatch | dispatch@busgo.local | CoachDesk26 |

- Choose Fill in, then Sign in. Use Create account for another passenger. Anyone using the same demo credentials shares that booking history.
- Search Chennai to Bangalore for tomorrow. Choose one to six passengers. Home updates seat counts and group fares as you change the search. Compare two or more departures side by side. Round trips use two separate bookings. Choose the return leg from the outbound ticket. Track Bus shows a timetable countdown without GPS. The sun or moon button saves the theme in this browser. Sort by fare or filter by departure time. Sundown has two decks. Meridian has one. All fares are per passenger in INR. Times are IST.
- Choose one seat per passenger, switching deck tabs as needed. Changing the selection starts a new five-minute hold for that session. Only one selection is held per browser session. Unconfirmed holds expire automatically or disappear when the server restarts.
- Enter a name for each seat, review and confirm. Each seat has its own PNR. Print the e-ticket or use your browser's Save as PDF. Use My bookings to cancel an individual seat before departure. Statuses use the scheduled start and duration.
- Sign out under Profile. Sign in with Dispatch to see free, booked and held seats by date, add a coach with a daily departure, pause or resume new sales, search bookings and cancel upcoming tickets. Pausing does not cancel existing tickets. Add a new departure and pause the old one to change a schedule without rewriting old tickets.

### Application structure

Eleven HTML pages share web/app.js and web/style.css. Node.js handles HTTP, session cookies and the existing scrypt password hashing. Java WebDesk uses prepared statements for authentication, roles, searches, services and tickets. It communicates over standard input/output and calls the original BookingDesk. No additional Java web framework is used.

The members table stores email, salt, passkey and access_level. The coaches table stores route_id, coach, decks, minutes and running. Both are created on first web launch by WebDesk. The original schema.sql initializes routes, seats and bookings. Each scheduled service has 20 seats. For the double deck, seats 1–10 are lower and 11–20 are upper.

Java checks holds and active bookings before writing. All passenger inserts run inside a single JDBC transaction. If any insert fails, rollback releases the entire group. The database also enforces a unique active seat per route and date. The seat page polls every two seconds, bookings every three and departures and dispatch every five. The console uses its own account for today.

### Scope and testing

This is a local academic demonstration. Schedules, durations and fares are sample data. No operator, GPS, payment, refund or email service is connected. Sessions end after 24 hours or on restart. Keep data private. Do not expose the demo credentials or server on a public network.

Run **.\run.cmd check-web** for isolated HTTP, Java and JDBC tests including registration, account isolation, simultaneous seat requests, search, role checks, holds, group fares, cancellation, rebooking and service creation. Run **.\run.cmd test** for Java tests including transaction rollback, hold expiry and the database uniqueness constraint. The screenshots below document the original console workflow.


## Console mode

Open PowerShell in CornerStone and enter `.\run.cmd`. The launcher compiles the Java files and starts the menu. Use **0** to exit. Run **one instance** at a time. This local classroom application uses an embedded HSQLDB database in data/bus and needs no database server.

The launcher uses JDK 25 and the HSQLDB JDBC driver already installed with Oracle SQLcl on this computer. On another Windows computer, put java and javac on PATH and place a compatible HSQLDB 2.x driver named hsqldb.jar beside run.cmd. The driver is external. The project does not connect to Oracle Database.

Try **2** → **101** → **7** → **Akhil**. Save the ticket number. Use **1** → **101** to see [XX] in seat 07. Use **4** to look up tickets. Choose **3**, enter the ticket number without # and confirm with **Y**. Check availability again.

## Route and seat tables

Each route ID represents one daily departure. Fares in rupees are illustrative. Each departure has five rows of four seats with an aisle in the middle.

| route_id | origin | destination | departure | fare |
|---|---|---|---|---:|
| 101 | Kakinada | Visakhapatnam | 07:30 | 350 |
| 102 | Rajahmundry | Vijayawada | 09:00 | 420 |
| 103 | Kakinada | Hyderabad | 20:30 | 950 |
| 104 | Chennai | Bangalore | 22:00 | 690 |
| 105 | Bangalore | Chennai | 21:00 | 720 |
| 106 | Chennai | Bangalore | 17:30 | 890 |

The **seats** table has 120 rows after the first web launch. Its primary key is the pair (route_id, seat_no). The following sample shows the availability query result immediately after booking ticket 1001.

| route_id | seat_no | Active ticket | Display |
|---|---:|---|---|
| 101 | 6 | None | 06 |
| 101 | 7 | 1001 | XX |
| 102 | 7 | None | 07 |

The **bookings** table stores an automatically generated ticket number, route ID, seat number, passenger, account, travel date and active flag. A foreign key requires a real seat. The unique constraint on (route_id, seat_no, travel_day, active) allows only one TRUE entry per seat. HSQLDB allows multiple NULL entries for cancelled bookings. Availability is calculated from active bookings so there is no second seat status to update.

## Seat allocation flowchart

```mermaid
flowchart TD
    A[Choose route] --> B{Valid route with free seats?}
    B -->|No| X[Show reason and return to menu]
    B -->|Yes| C[Display seat map]
    C --> D[Enter seat and passenger]
    D --> E{Valid name and free seat?}
    E -->|No| X
    E -->|Yes| F[Insert booking using JDBC]
    F --> G{Unique seat constraint satisfied?}
    G -->|No| X
    G -->|Yes| H[Show generated ticket number]
    H --> I[Return to menu]
```

## Modules and syllabus coverage

- **Unit I · Main** uses command-line arguments, integer conversion, loops, conditions, operators and a switch menu. Checks uses an array of competing threads.
- **Unit II · Main and BookingDesk** use objects, constructors, overloaded display methods, static and final members, String methods and StringBuilder for the seat map.
- **Unit III · Screen and Reservations** demonstrate an abstract class, inheritance, super, overriding, runtime method dispatch and an interface. Routes and BookingDesk each display different records through the same Screen method.
- **Unit IV · bus package** uses access modifiers, ArrayList of Integer, FileReader and BufferedReader. Setup reads one SQL statement per line from schema.sql on first launch.
- **Unit V · BookingDesk and Checks** use JDBC connections, prepared statements, result sets, multiple catch clauses, a checked BookingError, Thread, join and synchronized methods. Java serializes changes at the desk. The database independently rejects duplicate active seats.

The project applies concepts from all five units. Unrelated standalone lab exercises are outside the booking workflow.

## SQL queries

[Database setup](schema.sql) contains the complete table definitions and sample inserts. The application binds each question mark to a value using PreparedStatement.

```sql
SELECT * FROM routes ORDER BY route_id;

SELECT s.seat_no, b.ticket
FROM seats s LEFT JOIN bookings b
  ON s.route_id = b.route_id AND s.seat_no = b.seat_no
  AND b.active IS TRUE AND b.travel_day = ?
WHERE s.route_id = ? ORDER BY s.seat_no;

INSERT INTO bookings(route_id, seat_no, passenger, travel_day, account) VALUES (?, ?, ?, ?, ?);

SELECT ticket, route_id, seat_no, passenger FROM bookings
WHERE account = ? AND active IS TRUE ORDER BY ticket;

UPDATE bookings SET active = NULL WHERE ticket = ? AND account = ? AND active IS TRUE;
```

A cancellation succeeds only when exactly one row changes. Zero rows means the ticket is unknown or already cancelled. The next availability query shows the seat as free.

## Booking and cancellation screenshots

These captures show the console output and entered values in a terminal viewer. The application was closed and reopened between captures using a separate test database.

![Seat 07 booked on route 101](docs/booking.png)

![Ticket 1001 cancelled after restart](docs/cancellation.png)

## Verification

Run `.\run.cmd test` for an isolated in-memory test. It checks two threads requesting the same seat, a direct duplicate SQL insert, the same seat on another route, repeated cancellation, rebooking after cancellation and a full bus. The test leaves the project database unchanged.




