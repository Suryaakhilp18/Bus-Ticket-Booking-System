package bus;

import java.sql.*;

class Checks extends Thread {
    final BookingDesk desk;
    int ticket;
    Exception error;
    Checks(BookingDesk desk) { this.desk = desk; }
    public void run() {
        try { ticket = desk.book(101,1,"Test"); }
        catch (BookingError expected) { ticket = -1; }
        catch (Exception e) { error = e; }
    }
    static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }
    static void run(Connection db) throws Exception {
        BookingDesk d = new BookingDesk(db);
        WebDesk web=new WebDesk(db);
        String[] hold={"hold","test","104","2099-01-01","test-session","1,2"};
        web.execute(hold);
        String[] confirm={"confirm","test","104","2099-01-01","test-session","1,2","Passenger"," "};
        try { web.execute(confirm); throw new AssertionError(); }
        catch (BookingError expected) { check(expected.getMessage().contains("name")); }
        check(d.available(104,Date.valueOf(hold[3])).size()==20);
        check(db.getAutoCommit());
        web.holds.get("104/2099-01-01/1").until=0;
        confirm[7]="Second";
        try { web.execute(confirm); throw new AssertionError(); }
        catch (BookingError expected) { check(expected.getMessage().contains("expired")); }
        check(d.available(104,Date.valueOf(hold[3])).size()==20);
        System.out.println("PASS: group rollback after first insert, expired holds");

        check(d.available(101).size()==20);
        Checks[] pair = {new Checks(d),new Checks(d)};
        for (Checks t : pair) t.start();
        for (Checks t : pair) { t.join(); if (t.error!=null) throw t.error; }
        check(pair[0].ticket * pair[1].ticket < 0);
        check(d.available(101).size()==19);
        try (Statement s = db.createStatement()) {
            s.executeUpdate("INSERT INTO bookings(route_id,seat_no,passenger) VALUES(101,1,'Duplicate')");
            throw new AssertionError();
        } catch (SQLException e) { check("23505".equals(e.getSQLState())); }
        d.book(102,1,"Other route");
        int id = Math.max(pair[0].ticket,pair[1].ticket);
        d.cancel(id);
        try { d.cancel(id); throw new AssertionError(); }
        catch (BookingError expected) { }
        d.cancel(d.book(101,1,"Again"));
        for (int i=1;i<=20;i++) d.book(101,i,"Full");
        check(d.available(101).isEmpty());
        System.out.println("PASS: concurrency, unique key, route isolation, cancellation, rebooking, full bus");
    }
}

