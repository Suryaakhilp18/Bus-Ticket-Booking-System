package bus;

import java.io.*;
import java.sql.*;
import java.util.*;

class BookingError extends Exception {
    BookingError(String message) { super(message); }
}

interface Reservations {
    int book(int route, int seat, String name) throws SQLException, BookingError;
    void cancel(int ticket) throws SQLException, BookingError;
}

abstract class Screen {
    protected final Connection db;
    Screen(Connection db) { this.db = db; }
    abstract void show() throws SQLException;
}

class Routes extends Screen {
    Routes(Connection db) { super(db); }
    @Override void show() throws SQLException {
        System.out.println("\n  ROUTES    From              To                Time    Fare (INR)");
        try (Statement s = db.createStatement();
             ResultSet r = s.executeQuery("SELECT * FROM routes ORDER BY route_id")) {
            while (r.next())
                System.out.printf("  %-9d %-17s %-17s %-7s %d%n", r.getInt(1),
                    r.getString(2), r.getString(3), r.getString(4), r.getInt(5));
        }
    }
}

final class BookingDesk extends Screen implements Reservations {
    BookingDesk(Connection db) { super(db); }

    static void setup(Connection db) throws SQLException, IOException {
        try (ResultSet tables = db.getMetaData().getTables(null,"PUBLIC","BOOKINGS",null)) {
            if (tables.next()) return;
        }
        try (BufferedReader in = new BufferedReader(new FileReader("schema.sql"));
             Statement s = db.createStatement()) {
            String line;
            while ((line = in.readLine()) != null) s.execute(line);
        }
    }

    @Override void show() throws SQLException {
        System.out.println("\n  ACTIVE TICKETS");
        try (Statement s = db.createStatement();
             ResultSet r = s.executeQuery("SELECT ticket,route_id,seat_no,passenger FROM bookings WHERE account='console' AND travel_day=CURRENT_DATE AND active IS TRUE ORDER BY ticket")) {
            if (!r.next()) System.out.println("  No active tickets.");
            else do {
                System.out.printf("  #%d   Route %d   Seat %02d   %s%n",
                    r.getInt(1), r.getInt(2), r.getInt(3), r.getString(4));
            } while (r.next());
        }
    }

    ArrayList<Integer> available(int route) throws SQLException, BookingError {
        return available(route,null);
    }

    ArrayList<Integer> available(int route, java.sql.Date day) throws SQLException, BookingError {
        ArrayList<Integer> free = new ArrayList<>();
        String sql = "SELECT s.seat_no,b.ticket FROM seats s LEFT JOIN bookings b ON " +
            "s.route_id=b.route_id AND s.seat_no=b.seat_no AND b.active IS TRUE AND b.travel_day=COALESCE(CAST(? AS DATE),CURRENT_DATE) " +
            "WHERE s.route_id=? ORDER BY s.seat_no";
        try (PreparedStatement p = db.prepareStatement(sql)) {
            p.setDate(1,day);
            p.setInt(2,route);
            try (ResultSet r = p.executeQuery()) {
                if (!r.next()) throw new BookingError("Unknown route.");
                do {
                    if (r.getObject(2) == null) free.add(r.getInt(1));
                } while (r.next());
            }
        }
        return free;
    }

    public synchronized int book(int route, int seat, String name) throws SQLException, BookingError {
        return book(route,seat,name,null,"console");
    }

    synchronized int book(int route,int seat,String name,java.sql.Date day,String account) throws SQLException,BookingError {
        name = name.trim();
        if (name.isEmpty() || name.length()>60) throw new BookingError("Enter a name of 1 to 60 characters.");
        if (!available(route,day).contains(seat)) throw new BookingError("Seat unavailable.");
        String sql = "INSERT INTO bookings(route_id,seat_no,passenger,travel_day,account) VALUES(?,?,?,COALESCE(CAST(? AS DATE),CURRENT_DATE),?)";
        try (PreparedStatement p = db.prepareStatement(sql,Statement.RETURN_GENERATED_KEYS)) {
            p.setInt(1,route);
            p.setInt(2,seat);
            p.setDate(4,day);
            p.setString(5,account);
            p.setString(3,name);
            p.executeUpdate();
            try (ResultSet keys = p.getGeneratedKeys()) {
                if (!keys.next()) throw new SQLException("Check active tickets for your ticket number.");
                return keys.getInt(1);
            }
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) throw new BookingError("Seat already booked.");
            throw e;
        }
    }

    public synchronized void cancel(int ticket) throws SQLException, BookingError {
        cancel(ticket,"console");
    }

    void cancel(int ticket,String account) throws SQLException,BookingError {
        try (PreparedStatement p = db.prepareStatement(
                "UPDATE bookings SET active=NULL WHERE ticket=? AND account=? AND active IS TRUE")) {
            p.setInt(1,ticket);
            p.setString(2,account);
            if (p.executeUpdate()!=1) throw new BookingError("Ticket missing or already cancelled.");
        }
    }
}

