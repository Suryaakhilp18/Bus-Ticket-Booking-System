package bus;

import java.io.*;
import java.sql.*;
import java.util.ArrayList;
import java.util.HashMap;

// One ordered input stream owns this JDBC connection and the short-lived holds.
public class WebDesk {
    final Connection db;
    final BookingDesk desk;
    final HashMap<String,Hold> holds = new HashMap<>();
    static class Hold {
        String session;
        long until;
        Hold(String session) {
            this.session=session;
            until=System.currentTimeMillis()+300000;
        }
    }

    WebDesk(Connection db) throws Exception {
        this.db=db;
        BookingDesk.setup(db);
        desk=new BookingDesk(db);
        update("CREATE TABLE IF NOT EXISTS members(email VARCHAR(100) PRIMARY KEY, salt VARCHAR(128), passkey VARCHAR(160), access_level VARCHAR(12))");
        update("CREATE TABLE IF NOT EXISTS coaches(route_id INTEGER PRIMARY KEY REFERENCES routes(route_id), coach VARCHAR(40), decks INTEGER, minutes INTEGER, running INTEGER)");
        update("INSERT INTO coaches SELECT route_id,'Meridian',1,CASE route_id WHEN 101 THEN 240 WHEN 102 THEN 210 WHEN 103 THEN 660 ELSE 360 END,1 FROM routes WHERE route_id NOT IN (SELECT route_id FROM coaches)");
        if(rows("SELECT route_id FROM routes WHERE route_id=106").isEmpty())
            addRoute(106,"Chennai","Bangalore","17:30",890,"Sundown",2,390);
    }

    PreparedStatement prepare(String sql,Object[] values) throws SQLException {
        PreparedStatement p=db.prepareStatement(sql);
        for(int i=0;i<values.length;i++) p.setObject(i+1,values[i]);
        return p;
    }
    int update(String sql,Object... values) throws SQLException {
        try(PreparedStatement p=prepare(sql,values)){return p.executeUpdate();}
    }
    String rows(String sql,Object... values) throws SQLException {
        StringBuilder out=new StringBuilder();
        try(PreparedStatement p=prepare(sql,values);ResultSet r=p.executeQuery()){
            while(r.next()){
                for(int i=1;i<=r.getMetaData().getColumnCount();i++){
                    if(i>1) out.append('\t');
                    out.append(r.getString(i).replace('\n',' ').replace('\r',' ').replace('\t',' '));
                }
                out.append('\n');
            }
        }
        return out.toString();
    }

    void addRoute(int id,String origin,String dest,String time,int fare,String coach,int decks,int minutes) throws SQLException {
        db.setAutoCommit(false);
        try{
            update("INSERT INTO routes VALUES(?,?,?,?,?)",id,origin,dest,time,fare);
            update("INSERT INTO coaches VALUES(?,?,?,?,1)",id,coach,decks,minutes);
            for(int i=1;i<=20;i++) update("INSERT INTO seats VALUES(?,?)",id,i);
            db.commit();
        }catch(SQLException e){db.rollback();throw e;}
        finally{db.setAutoCommit(true);}
    }

    String execute(String[] a) throws Exception {
        String op=a[0], user=a[1];
        if(op.equals("salt")) return rows("SELECT salt FROM members WHERE email=?",user);
        if(op.equals("verify")) return rows("SELECT access_level FROM members WHERE email=? AND passkey=?",user,a[2]);
        if(op.equals("join")){
            if(!rows("SELECT email FROM members WHERE email=?",user).isEmpty())
                throw new BookingError("This account already exists.");
            update("INSERT INTO members VALUES(?,?,?,?)",user,a[2],a[3],a[4]);
            return "";
        }
        boolean admin=rows("SELECT access_level FROM members WHERE email=?",user).trim().equals("admin");
        String routes="SELECT r.route_id,origin,destination,departure,fare,coach,decks,minutes,running FROM routes r JOIN coaches c ON r.route_id=c.route_id";
        String tickets="SELECT ticket,route_id,seat_no,passenger,travel_day,CASE WHEN active IS TRUE THEN 1 ELSE 0 END,account FROM bookings";
        if(op.equals("routes"))return rows(routes+" ORDER BY r.route_id");
        if(op.equals("search"))return rows(routes+" WHERE running=1 AND LOWER(origin)=LOWER(?) AND LOWER(destination)=LOWER(?) ORDER BY departure",a[2],a[3]);
        if(op.equals("tickets"))return rows(tickets+" WHERE account=? ORDER BY ticket DESC",user);
        if(op.equals("cancel")){
            desk.cancel(Integer.parseInt(a[2]),user);
            return "";
        }
        if(op.startsWith("admin")){
            if(!admin)throw new BookingError("Administrator access required.");
            if(op.equals("adminList"))return rows(tickets+" ORDER BY ticket DESC");
            if(op.equals("adminCancel")){
                if(update("UPDATE bookings SET active=NULL WHERE ticket=? AND active IS TRUE",Integer.valueOf(a[2]))!=1)
                    throw new BookingError("Ticket is no longer active.");
            }else if(op.equals("adminAdd")){
                int id=Integer.parseInt(rows("SELECT MAX(route_id) FROM routes").trim())+1;
                addRoute(id,a[2],a[3],a[4],Integer.parseInt(a[5]),a[6],Integer.parseInt(a[7]),Integer.parseInt(a[8]));
                return id+"\n";
            }else if(op.equals("adminToggle")){
                if(update("UPDATE coaches SET running=? WHERE route_id=?",Integer.valueOf(a[3]),Integer.valueOf(a[2]))!=1)
                    throw new BookingError("Unknown coach.");
            }
            return "";
        }
        int route=Integer.parseInt(a[2]);
        Date date=Date.valueOf(a[3]);
        String session=a[4],prefix=route+"/"+date+"/";
        long now=System.currentTimeMillis();
        for(String k:new ArrayList<String>(holds.keySet()))
            if(holds.get(k).until<=now) holds.remove(k);
        ArrayList<Integer> free=desk.available(route,date);
        if(op.equals("map")){
            StringBuilder out=new StringBuilder();
            for(int n=1;n<=20;n++){
                Hold h=holds.get(prefix+n);
                String state=!free.contains(n)?"booked":h==null?"free":h.session.equals(session)?"mine":"held";
                out.append(n+"\t"+state+"\t"+(h==null?0:h.until-now)+"\n");
            }
            return out.toString();
        }
        if(!rows("SELECT running FROM coaches WHERE route_id=?",route).trim().equals("1"))
            throw new BookingError("Sales paused for this departure.");
        String[] seats=a[5].split(",");
        if(op.equals("hold")&&a[5].isEmpty())seats=new String[0];
        for(String s:seats){
            Hold h=holds.get(prefix+s);
            if(!free.contains(Integer.valueOf(s))||(h!=null&&!h.session.equals(session)))
                throw new BookingError("Seat unavailable. Choose another seat.");
            if(op.equals("confirm")&&h==null)throw new BookingError("Hold expired. Select your seats again.");
        }
        if(op.equals("hold")){
            for(String k:new ArrayList<String>(holds.keySet()))
                if(holds.get(k).session.equals(session))holds.remove(k);
            for(String s:seats) holds.put(prefix+s,new Hold(session));
            return "";
        }
        if(!op.equals("confirm")&&!op.equals("book"))throw new BookingError("Invalid operation.");
        int fare=Integer.parseInt(rows("SELECT fare FROM routes WHERE route_id=?",route).trim());
        StringBuilder result=new StringBuilder();
        db.setAutoCommit(false);
        try{
            for(int i=0;i<seats.length;i++){
                int id=desk.book(route,Integer.parseInt(seats[i]),a[6+i],date,user);
                result.append(id+"\t"+fare+"\n");
            }
            db.commit();
        }catch(Exception e){db.rollback();throw e;}
        finally{db.setAutoCommit(true);}
        for(String s:seats)holds.remove(prefix+s);
        return result.toString();
    }

    public static void main(String[] args) throws Exception {
        try(Connection db=DriverManager.getConnection("1".equals(System.getenv("BUSGO_CLOUD"))?"jdbc:hsqldb:mem:bus":"jdbc:hsqldb:file:data/bus;shutdown=true","SA","");
            BufferedReader in=new BufferedReader(new InputStreamReader(System.in,"UTF-8"))){
            WebDesk app=new WebDesk(db);
            System.out.println("READY");
            String line;
            while((line=in.readLine())!=null){
                try{System.out.print(app.execute(line.split("\t",-1)));}
                catch(BookingError e){System.out.println("!"+e.getMessage());}
                catch(Exception e){e.printStackTrace();System.out.println("!Database request failed.");}
                System.out.println(".");
            }
        }
    }
}
