/* =============================================
   AIRLINE RESERVATION SYSTEM - Storage Module
   ALL data reads come fresh from JSON files on each page load.
   localStorage is used only as a write-fallback + session cache.
   Data flow: JSON File (read) -> Memory/Storage (write) -> JSON File
   ============================================= */

const Storage = (function () {
    'use strict';

    // --- Storage Keys ---
    const KEYS = {
        flights: 'ars_flights',
        bookings: 'ars_bookings',
        passengers: 'ars_passengers',
        revenue: 'ars_revenue',
        notifications: 'ars_notifications'
    };

    // =============================================
    // READ FROM LOCALSTORAGE (session cache only)
    // Populated fresh from JSON files on each page load
    // =============================================
    function getCached(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            console.error('[Storage] Cache read error:', e);
            return null;
        }
    }

    function setCache(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            // Also notify Database to try writing to JSON file
            Database.setItem(key, data).catch(function (err) {
                console.warn('[Storage] JSON file write deferred:', err.message);
            });
            return true;
        } catch (e) {
            console.error('[Storage] Cache write error:', e);
            return false;
        }
    }

    // =============================================
    // INITIALIZATION
    // Fetches ALL JSON files fresh on every page load
    // =============================================
    async function freshLoad() {
        try {
            // This fetches each JSON file with cache: 'no-store'
            await Database.initialize();

            // Sync every dataset from Database memory into localStorage cache
            for (const key of Object.values(KEYS)) {
                const freshData = await Database.getItem(key);
                if (freshData !== null && freshData !== undefined) {
                    localStorage.setItem(key, JSON.stringify(freshData));
                }
            }

            console.log('[Storage] Fresh data loaded from JSON files');
            return true;
        } catch (e) {
            console.warn('[Storage] Fresh load failed:', e.message);

            // Emergency: try localStorage as last resort
            let hasLocalData = false;
            for (const key of Object.values(KEYS)) {
                if (localStorage.getItem(key) !== null) {
                    hasLocalData = true;
                    break;
                }
            }

            if (!hasLocalData) {
                // No data at all — seed from defaults
                console.log('[Storage] No data found. Seeding defaults...');
                setCache(KEYS.flights, Database.getSeedFlights());
                setCache(KEYS.bookings, []);
                setCache(KEYS.passengers, []);
                setCache(KEYS.revenue, { total: 0, transactions: [] });
                setCache(KEYS.notifications, []);
            }
            return false;
        }
    }

    // Run immediately on page load
    (function init() {
        freshLoad();
    })();

    // =============================================
    // GET DATA — returns from localStorage cache
    // which was populated fresh from JSON files at init
    // =============================================
    function getData(key) {
        let data = getCached(key);
        if (!data) {
            // Fallback: seed defaults if cache is empty
            if (key === KEYS.flights) {
                data = Database.getSeedFlights();
            } else if (key === KEYS.revenue) {
                data = { total: 0, transactions: [] };
            } else {
                data = [];
            }
            setCache(key, data);
        }
        return data;
    }

    // --- Generate Unique IDs ---
    function generateFlightId() {
        const flights = getFlights();
        const count = flights.length + 1;
        return 'ARS-' + (1000 + count);
    }

    function generateBookingId() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let id = 'BK-';
        for (let i = 0; i < 6; i++) {
            id += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return id;
    }

    function generatePassengerId() {
        const passengers = getPassengers();
        return 'P-' + (1001 + passengers.length);
    }

    // --- Generate Seats for a Flight ---
    function generateSeats(totalSeats) {
        const seats = [];
        const rows = Math.ceil(totalSeats / 6);
        const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
        let count = 0;

        for (let row = 1; row <= rows; row++) {
            for (let col = 0; col < 6; col++) {
                if (count >= totalSeats) break;
                const seatNo = row + letters[col];
                let type = 'middle';
                if (col === 0 || col === 5) type = 'window';
                else if (col === 2 || col === 3) type = 'aisle';
                let isEmergency = (row === 5 || row === 6 || row === 15 || row === 16);
                seats.push({
                    seatNo: seatNo, type: type, status: 'available',
                    isEmergency: isEmergency, row: row, col: col
                });
                count++;
            }
        }
        return seats;
    }

    // =============================================
    // FLIGHT OPERATIONS
    // =============================================
    function getFlights() {
        return getData(KEYS.flights);
    }

    function saveFlights(flights) {
        return setCache(KEYS.flights, flights);
    }

    function addFlight(flight) {
        const flights = getFlights();
        flight.flightId = generateFlightId();
        flight.seats = generateSeats(flight.totalSeats);
        flight.availableSeats = flight.totalSeats;
        flights.push(flight);
        return saveFlights(flights) ? flight : null;
    }

    function updateFlight(flightId, updatedData) {
        const flights = getFlights();
        const index = flights.findIndex(f => f.flightId === flightId);
        if (index === -1) return false;
        flights[index] = { ...flights[index], ...updatedData };
        return saveFlights(flights);
    }

    function deleteFlight(flightId) {
        let flights = getFlights();
        flights = flights.filter(f => f.flightId !== flightId);
        return saveFlights(flights);
    }

    function getFlight(flightId) {
        const flights = getFlights();
        return flights.find(f => f.flightId === flightId) || null;
    }

    function searchFlights(query) {
        const flights = getFlights();
        const q = query.toLowerCase();
        return flights.filter(f =>
            f.flightId.toLowerCase().includes(q) ||
            f.airline.toLowerCase().includes(q) ||
            f.departure.toLowerCase().includes(q) ||
            f.destination.toLowerCase().includes(q) ||
            f.departureDate.includes(q) ||
            f.status.toLowerCase().includes(q)
        );
    }

    function filterFlightsByStatus(status) {
        const flights = getFlights();
        if (status === 'All') return flights;
        return flights.filter(f => f.status === status);
    }

    function getFlightsByDate(date) {
        const flights = getFlights();
        return flights.filter(f => f.departureDate === date);
    }

    // =============================================
    // BOOKING OPERATIONS
    // =============================================
    function getBookings() {
        return getData(KEYS.bookings);
    }

    function saveBookings(bookings) {
        return setCache(KEYS.bookings, bookings);
    }

    function createBooking(bookingData) {
        const bookings = getBookings();
        const booking = {
            bookingId: generateBookingId(),
            ...bookingData,
            bookingDate: new Date().toISOString().split('T')[0],
            paymentStatus: 'Paid',
            bookingStatus: 'Confirmed'
        };
        bookings.push(booking);

        // Update flight seats
        const flights = getFlights();
        const flight = flights.find(f => f.flightId === bookingData.flightNumber);
        if (flight) {
            flight.availableSeats = Math.max(0, flight.availableSeats - 1);
            const seat = flight.seats.find(s => s.seatNo === bookingData.seatNumber);
            if (seat) seat.status = 'booked';
            saveFlights(flights);
        }

        addRevenue(booking.grandTotal || 0);
        saveBookings(bookings);
        return booking;
    }

    function cancelBooking(bookingId) {
        const bookings = getBookings();
        const booking = bookings.find(b => b.bookingId === bookingId);
        if (!booking || booking.bookingStatus === 'Cancelled') return null;

        booking.bookingStatus = 'Cancelled';
        booking.paymentStatus = 'Refunded';

        const flights = getFlights();
        const flight = flights.find(f => f.flightId === booking.flightNumber);
        if (flight) {
            flight.availableSeats = Math.min(flight.totalSeats, flight.availableSeats + 1);
            const seat = flight.seats.find(s => s.seatNo === booking.seatNumber);
            if (seat) seat.status = 'available';
            saveFlights(flights);
        }

        saveBookings(bookings);
        return booking;
    }

    function getBooking(bookingId) {
        const bookings = getBookings();
        return bookings.find(b => b.bookingId === bookingId) || null;
    }

    function searchBookings(query) {
        const bookings = getBookings();
        const q = query.toLowerCase();
        return bookings.filter(b =>
            b.bookingId.toLowerCase().includes(q) ||
            b.passengerName.toLowerCase().includes(q) ||
            b.flightNumber.toLowerCase().includes(q) ||
            b.cnic.toLowerCase().includes(q) ||
            b.departure.toLowerCase().includes(q) ||
            b.destination.toLowerCase().includes(q)
        );
    }

    function getTodayBookings() {
        const today = new Date().toISOString().split('T')[0];
        return getBookings().filter(b => b.bookingDate === today);
    }

    // =============================================
    // PASSENGER OPERATIONS
    // =============================================
    function getPassengers() {
        return getData(KEYS.passengers);
    }

    function savePassengers(passengers) {
        return setCache(KEYS.passengers, passengers);
    }

    function addPassenger(passengerData) {
        const passengers = getPassengers();
        const passenger = {
            passengerId: generatePassengerId(),
            ...passengerData,
            bookingDate: new Date().toISOString().split('T')[0]
        };
        passengers.push(passenger);
        savePassengers(passengers);
        return passenger;
    }

    function updatePassenger(passengerId, updatedData) {
        const passengers = getPassengers();
        const index = passengers.findIndex(p => p.passengerId === passengerId);
        if (index === -1) return false;
        passengers[index] = { ...passengers[index], ...updatedData };
        return savePassengers(passengers);
    }

    function deletePassenger(passengerId) {
        let passengers = getPassengers();
        passengers = passengers.filter(p => p.passengerId !== passengerId);
        return savePassengers(passengers);
    }

    function searchPassengers(query) {
        const passengers = getPassengers();
        const q = query.toLowerCase();
        return passengers.filter(p =>
            p.passengerId.toLowerCase().includes(q) ||
            p.fullName.toLowerCase().includes(q) ||
            p.passport.toLowerCase().includes(q) ||
            p.phone.includes(q) ||
            p.flightNumber.toLowerCase().includes(q) ||
            (p.bookingId && p.bookingId.toLowerCase().includes(q))
        );
    }

    // =============================================
    // REVENUE OPERATIONS
    // =============================================
    function getRevenue() {
        return getData(KEYS.revenue);
    }

    function addRevenue(amount) {
        const revenue = getRevenue();
        revenue.total += amount;
        revenue.transactions.push({
            amount: amount,
            date: new Date().toISOString().split('T')[0],
            timestamp: new Date().toISOString()
        });
        return setCache(KEYS.revenue, revenue);
    }

    // =============================================
    // NOTIFICATION OPERATIONS
    // =============================================
    function getNotifications() {
        return getData(KEYS.notifications);
    }

    function addNotification(message, type) {
        if (!type) type = 'info';
        const notifications = getNotifications();
        notifications.push({
            id: Date.now(),
            message: message,
            type: type,
            date: new Date().toISOString().split('T')[0],
            read: false,
            timestamp: new Date().toISOString()
        });
        if (notifications.length > 50) notifications.shift();
        return setCache(KEYS.notifications, notifications);
    }

    function markNotificationRead(id) {
        const notifications = getNotifications();
        const notif = notifications.find(n => n.id === id);
        if (notif) {
            notif.read = true;
            setCache(KEYS.notifications, notifications);
        }
    }

    function clearNotifications() {
        return setCache(KEYS.notifications, []);
    }

    // =============================================
    // DASHBOARD STATS
    // =============================================
    function getDashboardStats() {
        const flights = getFlights();
        const bookings = getBookings();
        const passengers = getPassengers();
        const revenue = getRevenue();
        const today = new Date().toISOString().split('T')[0];

        const totalSeats = flights.reduce((sum, f) => sum + f.totalSeats, 0);
        const availableSeats = flights.reduce((sum, f) => sum + f.availableSeats, 0);

        return {
            totalFlights: flights.length,
            totalSeats: totalSeats,
            availableSeats: availableSeats,
            bookedSeats: totalSeats - availableSeats,
            cancelledBookings: bookings.filter(b => b.bookingStatus === 'Cancelled').length,
            todayFlights: flights.filter(f => f.departureDate === today).length,
            totalPassengers: passengers.length,
            totalRevenue: revenue.total
        };
    }

    // =============================================
    // REPORT DATA
    // =============================================
    function getReportData(period) {
        const bookings = getBookings();
        const flights = getFlights();
        const today = new Date();
        let filtered = [];

        if (period === 'daily') {
            const todayStr = today.toISOString().split('T')[0];
            filtered = bookings.filter(b => b.bookingDate === todayStr);
        } else if (period === 'weekly') {
            const weekAgo = new Date(today);
            weekAgo.setDate(weekAgo.getDate() - 7);
            filtered = bookings.filter(b => new Date(b.bookingDate) >= weekAgo);
        } else if (period === 'monthly') {
            const monthAgo = new Date(today);
            monthAgo.setMonth(monthAgo.getMonth() - 1);
            filtered = bookings.filter(b => new Date(b.bookingDate) >= monthAgo);
        } else {
            filtered = bookings;
        }

        const totalRevenue = filtered.reduce((sum, b) => sum + (b.grandTotal || 0), 0);
        const occupancy = flights.map(f => ({
            flightId: f.flightId,
            airline: f.airline,
            departure: f.departure,
            destination: f.destination,
            totalSeats: f.totalSeats,
            availableSeats: f.availableSeats,
            bookedSeats: f.totalSeats - f.availableSeats,
            occupancyRate: ((f.totalSeats - f.availableSeats) / f.totalSeats * 100).toFixed(1)
        }));

        return {
            total: filtered.length,
            confirmed: filtered.filter(b => b.bookingStatus === 'Confirmed').length,
            cancelled: filtered.filter(b => b.bookingStatus === 'Cancelled').length,
            totalRevenue: totalRevenue,
            bookings: filtered,
            occupancy: occupancy
        };
    }

    // =============================================
    // SYNC / EXPORT / IMPORT
    // =============================================
    function exportAllData() {
        return Database.exportDatabase();
    }

    function importAllData(exportData) {
        return Database.importDatabase(exportData).then(function (success) {
            if (success) {
                // Reload fresh data into localStorage
                return freshLoad();
            }
            return false;
        });
    }

    function getDatabaseInfo() {
        return Database.getDatabaseInfo();
    }

    /** Write all current data to JSON files (opens browser file picker) */
    function syncToFiles() {
        return Database.syncToFiles();
    }

    /** Re-fetch all data from JSON files */
    function reloadFromFiles() {
        return freshLoad();
    }

    // =============================================
    // PUBLIC API
    // =============================================
    return {
        getFlights, saveFlights, addFlight, updateFlight, deleteFlight,
        getFlight, searchFlights, filterFlightsByStatus, getFlightsByDate,

        getBookings, saveBookings, createBooking, cancelBooking,
        getBooking, searchBookings, getTodayBookings,

        getPassengers, savePassengers, addPassenger, updatePassenger,
        deletePassenger, searchPassengers,

        getRevenue, addRevenue,

        getNotifications, addNotification, markNotificationRead, clearNotifications,

        getDashboardStats, getReportData,

        generateFlightId, generateBookingId,

        exportAllData, importAllData, getDatabaseInfo, syncToFiles, reloadFromFiles,

        KEYS: KEYS
    };
})();
