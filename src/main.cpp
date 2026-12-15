#include <boost/beast/core.hpp>
#include <boost/beast/http.hpp>
#include <boost/asio.hpp>
#include <fstream>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>
#include <cstdlib>
#include <algorithm>

namespace beast = boost::beast;
namespace http = beast::http;
namespace net = boost::asio;
using tcp = net::ip::tcp;

std::string readFile(const std::string& path) {
    std::ifstream file(path);
    if (!file) return "File not found: " + path;
    std::ostringstream out; out << file.rdbuf(); return out.str();
}
std::string jsonEscape(const std::string& s) {
    std::string out;
    for (char c : s) { if (c == '"' || c == '\\') out += '\\'; if (c == '\n') out += "\\n"; else out += c; }
    return out;
}
std::string queryValue(const std::string& target, const std::string& key, const std::string& fallback) {
    auto q = target.find('?'); if (q == std::string::npos) return fallback;
    std::string query = target.substr(q + 1), token = key + "=";
    auto p = query.find(token); if (p == std::string::npos) return fallback;
    p += token.size(); auto e = query.find('&', p); return query.substr(p, e == std::string::npos ? e : e-p);
}
struct Recommendation { std::string tier, controller, sensors, communication, extras, cost, reason, calibration; };
Recommendation recommend(const std::string& method, const std::string& soil) {
    Recommendation r;
    if (method == "Lagrange") {
        r = {"Advanced", "ESP32", "Field-grade FDR/TDR (or calibrated capacitive probes)", "LoRa SX1276", "Flow + pressure feedback; solar power; IP65 enclosure", "₹30,000–40,000", "Advanced sensing is a reasonable engineering choice when testing higher-order spatial estimation across uneven fields. The paper does not experimentally prove this method-to-hardware mapping.", "Calibrate probes for the selected soil and verify estimates against reference samples."};
    } else if (method == "Piecewise") {
        r = {"Balanced (upgradeable)", "ESP32", "Capacitive probes; add probes at zone boundaries where needed", "LoRa SX1276", "Flow meter; pressure sensor; 12 V normally-closed valves", "₹18,000–22,000", "A balanced multi-zone setup is a practical starting point for locally varying sections. Add sensor nodes only where field measurements justify them; the paper does not prescribe a unique hardware tier for Piecewise.", "Calibrate each zone and check transitions between adjacent field sections."};
    } else {
        r = {"Balanced (recommended baseline)", "ESP32", "Capacitive probes (one per zone)", "LoRa SX1276", "Flow meter; pressure sensor; 12 V normally-closed valves; BME280/DS18B20", "₹18,000–22,000", "The paper recommends Linear interpolation as the primary starting method and a balanced four-zone prototype.", "Calibrate capacitive probes using local soil samples before setting moisture thresholds."};
    }
    if (soil == "Clay") r.calibration += " Clay can retain substantial water; distinguish measured moisture from plant-available water.";
    else if (soil == "Sandy") r.calibration += " Sandy soil can drain quickly; use suitable sampling frequency and crop-specific thresholds.";
    else if (soil == "Clay Loam") r.calibration += " Calibrate by zone because texture and moisture retention may vary across the plot.";
    else if (soil == "Sandy Loam") r.calibration += " Validate probe readings against local soil samples and crop-stage thresholds.";
    else if (soil == "Loam") r.calibration += " Establish local field-capacity and wilting-point references for threshold setting.";
    else r.calibration += " Confirm the soil classification in the field before using it for irrigation decisions.";
    return r;
}
std::string recommendationJson(const std::string& method, const std::string& soil) {
    auto r = recommend(method, soil);
    std::ostringstream o;
    o << "{\"method\":\"" << jsonEscape(method) << "\",\"soil\":\"" << jsonEscape(soil)
      << "\",\"tier\":\"" << jsonEscape(r.tier) << "\",\"controller\":\"" << jsonEscape(r.controller)
      << "\",\"sensors\":\"" << jsonEscape(r.sensors) << "\",\"communication\":\"" << jsonEscape(r.communication)
      << "\",\"extras\":\"" << jsonEscape(r.extras) << "\",\"cost\":\"" << jsonEscape(r.cost)
      << "\",\"reason\":\"" << jsonEscape(r.reason) << "\",\"calibration\":\"" << jsonEscape(r.calibration) << "\"}";
    return o.str();
}
std::string csvSummary() {
    std::ifstream f("data/agriculture.csv");
    if (!f) return "{\"error\":\"CSV not found. Run the server from the project folder.\"}";
    std::string line; std::getline(f,line); int rows=0; double moisture=0, temp=0, humidity=0;
    while (std::getline(f,line)) {
        std::stringstream ss(line); std::vector<std::string> cells; std::string cell;
        while (std::getline(ss,cell,',')) cells.push_back(cell);
        if (cells.size() < 10) continue;
        try { humidity += std::stod(cells[2]); temp += std::stod(cells[4]); moisture += std::stod(cells[5]); ++rows; } catch (...) {}
    }
    if (!rows) return "{\"error\":\"No valid CSV rows\"}";
    std::ostringstream o; o << "{\"records\":" << rows << ",\"avgMoisture\":" << moisture/rows << ",\"avgTemperature\":" << temp/rows << ",\"avgHumidity\":" << humidity/rows << "}"; return o.str();
}
void send(tcp::socket& socket, http::request<http::string_body>& req, const std::string& body, const std::string& type="application/json", http::status status=http::status::ok) {
    http::response<http::string_body> res{status, req.version()}; res.set(http::field::server,"AgriSmart C++"); res.set(http::field::content_type,type); res.set(http::field::access_control_allow_origin,"*"); res.keep_alive(false); res.body()=body; res.prepare_payload(); http::write(socket,res);
}
void handle(tcp::socket& socket) {
    beast::flat_buffer buffer; http::request<http::string_body> req; http::read(socket,buffer,req);
    std::string target(req.target());
    if (target == "/" || target == "/index.html") send(socket,req,readFile("web/index.html"),"text/html; charset=utf-8");
    else if (target == "/style.css") send(socket,req,readFile("web/style.css"),"text/css; charset=utf-8");
    else if (target == "/app.js") send(socket,req,readFile("web/app.js"),"application/javascript; charset=utf-8");
    else if (target.rfind("/api/recommendation",0)==0) {
        auto method=queryValue(target,"method","Linear"), soil=queryValue(target,"soil","Clay");
        const std::vector<std::string> methods={"Linear","Lagrange","Piecewise"};
        const std::vector<std::string> soils={"Clay","Clay Loam","Sandy","Sandy Loam","Loam","Silty Loam"};
        if (std::find(methods.begin(),methods.end(),method)==methods.end() || std::find(soils.begin(),soils.end(),soil)==soils.end()) send(socket,req,"{\"error\":\"Invalid method or soil type\"}","application/json",http::status::bad_request);
        else send(socket,req,recommendationJson(method,soil));
    }
    else if (target=="/api/summary") send(socket,req,csvSummary());
    else if (target=="/api/health") send(socket,req,"{\"status\":\"ok\"}");
    else send(socket,req,"Not found","text/plain",http::status::not_found);
}
int main() {
    try {
        net::io_context ioc{1}; int port = std::getenv("PORT") ? std::atoi(std::getenv("PORT")) : 8080; tcp::acceptor acceptor{ioc,{net::ip::make_address("0.0.0.0"),static_cast<unsigned short>(port)}};
        std::cout << "AgriSmart running at http://localhost:" << port << "\n";
        for (;;) { tcp::socket socket{ioc}; acceptor.accept(socket); try { handle(socket); } catch (const std::exception& e) { std::cerr << e.what() << '\n'; } }
    } catch (const std::exception& e) { std::cerr << "Server error: " << e.what() << '\n'; return 1; }
}
