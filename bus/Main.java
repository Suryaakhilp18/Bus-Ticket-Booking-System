package bus;

import java.sql.*;
import java.io.*;
import java.util.*;

public class Main {
    static final Scanner input = new Scanner(System.in);
    static String ask(String prompt) {
        System.out.print("  " + prompt + " > ");
        return input.nextLine().trim();
    }
    static int number(String prompt) { return Integer.parseInt(ask(prompt)); }

    static void display(Screen screen) throws SQLException { screen.show(); }
    static void display(BookingDesk desk, int route) throws SQLException, BookingError {
        ArrayList<Integer> free = desk.available(route);
        System.out.printf("%n  ROUTE %d    %d / 20 free    XX = booked%n",route,free.size());
        StringBuilder map = new StringBuilder();
        for (int n=1; n<=20; n++) {
            map.append(n%4==1 ? "     " : n%4==3 ? "      " : " ");
            map.append(free.contains(n) ? String.format("[%02d]",n) : "[XX]");
            if (n%4==0) map.append("\n");
        }
        System.out.print(map);
        if (free.isEmpty()) throw new BookingError("Bus full.");
    }

    static void run(Connection db) throws SQLException {
        BookingDesk desk = new BookingDesk(db);
        Routes routes = new Routes(db);
        while (true) {
            System.out.println("\n  BUS DESK   |   1 Seats   2 Book   3 Cancel   4 Tickets   0 Exit");
            try {
                int choice = number("Choice");
                switch (choice) {
                    case 0: return;
                    case 1:
                    case 2:
                        display(routes);
                        int route = number("Route ID");
                        display(desk,route);
                        if (choice==2) {
                            System.out.println("\n  BOOK A SEAT");
                            int seat = number("Seat");
                            int id = desk.book(route,seat,ask("Passenger"));
                            System.out.printf("  Confirmed   Ticket #%d   Route %d   Seat %02d%n",id,route,seat);
                        }
                        break;
                    case 3:
                        System.out.println("\n  CANCEL TICKET");
                        display(desk);
                        int ticket = number("Ticket number");
                        if ("Y".equalsIgnoreCase(ask("Cancel #" + ticket + "? Y/N"))) {
                            desk.cancel(ticket);
                            System.out.println("  Cancelled #" + ticket + ". Seat released.");
                        } else System.out.println("  No changes made.");
                        break;
                    case 4: display(desk); break;
                    default: System.out.println("  Choose 0 to 4.");
                }
            } catch (NumberFormatException e) {
                System.out.println("  Enter a whole number.");
            } catch (BookingError e) {
                System.out.println("  " + e.getMessage());
            } catch (NoSuchElementException e) { return; }
        }
    }

    public static void main(String[] args) throws Exception {
        boolean test = args.length>0 && args[0].equals("test");
        String url = "jdbc:hsqldb:" + (test ? "mem:check" : "file:data/bus") + ";shutdown=true";
        try (Connection db = DriverManager.getConnection(url,"SA","")) {
            BookingDesk.setup(db);
            if (test) Checks.run(db);
            else run(db);
        }
    }
}
