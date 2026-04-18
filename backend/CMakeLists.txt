cmake_minimum_required(VERSION 3.10)
project(banking_server)

set(CMAKE_CXX_STANDARD 17)

find_package(PkgConfig REQUIRED)
pkg_check_modules(MYSQL REQUIRED mysqlclient)

add_executable(banking_server src/main.cpp)

target_include_directories(banking_server PRIVATE
    ${MYSQL_INCLUDE_DIRS}
    /usr/include
)

target_link_libraries(banking_server
    ${MYSQL_LIBRARIES}
    pthread
)
