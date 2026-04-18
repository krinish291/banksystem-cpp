#include "httplib.h"
#include "json.hpp"
#include <mysql/mysql.h>
#include <string>
#include <iostream>
#include <unistd.h>

using json = nlohmann::json;

class Database {
    MYSQL* conn = nullptr;

public:
    bool connect(const char* host, const char* user, const char* pass,
                 const char* db, int port) {
        if (conn) mysql_close(conn);
        conn = mysql_init(nullptr);
        if (!conn) return false;

        if (!mysql_real_connect(conn, host, user, pass, db, port,
                                nullptr, CLIENT_MULTI_STATEMENTS)) {
            std::cerr << "MySQL error: " << mysql_error(conn) << std::endl;
            return false;
        }
        return true;
    }

    json callProcedure(const std::string& query) {
        json results = json::array();

        if (mysql_real_query(conn, query.c_str(), query.length())) {
            throw std::runtime_error(mysql_error(conn));
        }

        do {
            MYSQL_RES* result = mysql_store_result(conn);
            if (result) {
                MYSQL_FIELD* fields = mysql_fetch_fields(result);
                int num_fields = mysql_num_fields(result);
                MYSQL_ROW row;

                while ((row = mysql_fetch_row(result))) {
                    json obj = json::object();
                    for (int i = 0; i < num_fields; i++) {
                        if (row[i])
                            obj[fields[i].name] = std::string(row[i]);
                        else
                            obj[fields[i].name] = nullptr;
                    }
                    results.push_back(obj);
                }
                mysql_free_result(result);
            }
        } while (mysql_next_result(conn) == 0);

        return results;
    }

    std::string escape(const std::string& str) {
        std::string buf(str.length() * 2 + 1, '\0');
        unsigned long len = mysql_real_escape_string(conn, &buf[0], str.c_str(), str.length());
        buf.resize(len);
        return buf;
    }

    ~Database() {
        if (conn) mysql_close(conn);
    }
};

// Extract int from JSON value that may be string or number
static int getInt(const json& val) {
    if (val.is_number()) return val.get<int>();
    return std::stoi(val.get<std::string>());
}

// Extract double from JSON value that may be string or number
static double getDouble(const json& val) {
    if (val.is_number()) return val.get<double>();
    return std::stod(val.get<std::string>());
}

static json successResponse(const json& data) {
    return json{{"success", true}, {"data", data}};
}

static json errorResponse(const std::string& msg) {
    return json{{"success", false}, {"error", msg}};
}

int main() {
    const char* db_host = std::getenv("DB_HOST") ? std::getenv("DB_HOST") : "mysql";
    const char* db_user = std::getenv("DB_USER") ? std::getenv("DB_USER") : "root";
    const char* db_pass = std::getenv("DB_PASS") ? std::getenv("DB_PASS") : "root123";
    const char* db_name = std::getenv("DB_NAME") ? std::getenv("DB_NAME") : "banking_db";

    Database db;
    bool connected = false;
    for (int i = 0; i < 30; i++) {
        if (db.connect(db_host, db_user, db_pass, db_name, 3306)) {
            std::cout << "Connected to MySQL!" << std::endl;
            connected = true;
            break;
        }
        std::cout << "Waiting for MySQL... (" << i + 1 << "/30)" << std::endl;
        sleep(2);
    }

    if (!connected) {
        std::cerr << "Failed to connect to MySQL after 30 retries." << std::endl;
        return 1;
    }

    httplib::Server svr;

    // CORS middleware
    svr.set_pre_routing_handler([](const httplib::Request& req, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type");
        if (req.method == "OPTIONS") {
            res.status = 204;
            return httplib::Server::HandlerResponse::Handled;
        }
        return httplib::Server::HandlerResponse::Unhandled;
    });

    // ── User endpoints ──

    svr.Post("/api/users", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            auto body = json::parse(req.body);
            std::string q = "CALL sp_create_user('"
                + db.escape(body["name"].get<std::string>()) + "','"
                + db.escape(body["email"].get<std::string>()) + "','"
                + db.escape(body["phone"].get<std::string>()) + "')";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result[0]).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    svr.Get("/api/users", [&db](const httplib::Request&, httplib::Response& res) {
        try {
            auto result = db.callProcedure("CALL sp_get_users()");
            res.set_content(successResponse(result).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    // ── Account endpoints ──

    svr.Post("/api/accounts/open", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            auto body = json::parse(req.body);
            std::string q = "CALL sp_open_account("
                + std::to_string(getInt(body["user_id"])) + ")";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result[0]).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    svr.Post("/api/accounts/close", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            auto body = json::parse(req.body);
            std::string q = "CALL sp_close_account("
                + std::to_string(getInt(body["account_id"])) + ")";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result[0]).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    svr.Get(R"(/api/accounts/user/(\d+))", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            std::string q = "CALL sp_get_user_accounts(" + req.matches[1].str() + ")";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    // ── Transaction endpoints ──

    svr.Post("/api/transactions/credit", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            auto body = json::parse(req.body);
            std::string q = "CALL sp_credit("
                + std::to_string(getInt(body["account_id"])) + ","
                + std::to_string(getDouble(body["amount"])) + ",'"
                + db.escape(body["description"].get<std::string>()) + "')";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result[0]).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    svr.Post("/api/transactions/debit", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            auto body = json::parse(req.body);
            std::string q = "CALL sp_debit("
                + std::to_string(getInt(body["account_id"])) + ","
                + std::to_string(getDouble(body["amount"])) + ",'"
                + db.escape(body["description"].get<std::string>()) + "')";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result[0]).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    svr.Get(R"(/api/transactions/(\d+))", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            std::string q = "CALL sp_get_transactions(" + req.matches[1].str() + ")";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    // ── Transfer endpoint ──

    svr.Post("/api/transactions/transfer", [&db](const httplib::Request& req, httplib::Response& res) {
        try {
            auto body = json::parse(req.body);
            std::string q = "CALL sp_transfer("
                + std::to_string(getInt(body["from_account_id"])) + ","
                + std::to_string(getInt(body["to_account_id"])) + ","
                + std::to_string(getDouble(body["amount"])) + ",'"
                + db.escape(body["description"].get<std::string>()) + "')";
            auto result = db.callProcedure(q);
            res.set_content(successResponse(result[0]).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 400;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    svr.Get("/api/accounts/active", [&db](const httplib::Request&, httplib::Response& res) {
        try {
            auto result = db.callProcedure("CALL sp_get_all_active_accounts()");
            res.set_content(successResponse(result).dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(errorResponse(e.what()).dump(), "application/json");
        }
    });

    std::cout << "Banking API server running on port 8080" << std::endl;
    svr.listen("0.0.0.0", 8080);
    return 0;
}
