
package tn.civitrack;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.sql.Statement;

import tn.civitrack.dao.DatabaseConnection;

public class DatabaseConnectionTest {

    public static void main(String[] args) {
        try (Connection connection = DatabaseConnection.getConnection()) {

            System.out.println("CONNECTION SUCCESS");

            DatabaseMetaData meta = connection.getMetaData();

            System.out.println("Database: " + meta.getDatabaseProductName());
            System.out.println("Version: " + meta.getDatabaseProductVersion());
            System.out.println("User: " + meta.getUserName());

            try (Statement statement = connection.createStatement();
                 ResultSet result = statement.executeQuery(
                     "SELECT DATABASE(), CURRENT_USER(), VERSION()")) {

                if (result.next()) {
                    System.out.println("Schema: " + result.getString(1));
                    System.out.println("Authenticated as: " + result.getString(2));
                    System.out.println("MySQL version: " + result.getString(3));
                }
            }

        } catch (Exception e) {
            System.err.println("CONNECTION FAILED");
            e.printStackTrace();
        }
    }
}
