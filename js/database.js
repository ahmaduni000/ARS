/* =============================================
   AIRLINE RESERVATION SYSTEM - JSON File Database
   ALWAYS reads fresh from data/*.json via fetch()
   Writes via File System Access API (browser) + localStorage fallback
   ============================================= */

const Database = (function () {
    'use strict';

    const FILE_PATHS = {
        flights: 'data/flights.json',
        bookings: 'data/bookings.json',
        passengers: 'data/passengers.json',
        revenue: 'data/revenue.json',
        notifications: 'data/notifications.json'
    };

    const KEYS = {
        flights: 'ars_flights',
        bookings: 'ars_bookings',
        passengers: 'ars_passengers',
        revenue: 'ars_revenue',
        notifications: 'ars_notifications'
    };

    // =============================================
    // STATE
    // =============================================
    let memoryCache = {};
    let dirHandle = null;
    let fileHandles = {};
    const hasFileSystemAccess = 'showDirectoryPicker' in window;

    // =============================================
    // FETCH JSON FILE (ALWAYS fresh — no cache)
    // =============================================
    async function fetchJSON(path) {
        try {
            const response = await fetch(path, { cache: 'no-store' });
            if (!response.ok) {
                if (response.status === 404) return null;
                throw new Error('HTTP ' + response.status);
            }
            const text = await response.text();
            return text ? JSON.parse(text) : null;
        } catch (e) {
            console.warn('[DB] fetch failed for ' + path + ':', e.message);
            return null;
        }
    }

    // =============================================
    // FILE SYSTEM ACCESS API (for WRITES)
    // =============================================
    async function requestDirectoryAccess() {
        if (!hasFileSystemAccess) return false;
        if (dirHandle) return true;
        try {
            dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
            fileHandles = {};
            return true;
        } catch (e) {
            console.warn('[DB] Directory access denied:', e.message);
            dirHandle = null;
            return false;
        }
    }

    async function getFileHandle(filename) {
        if (!dirHandle) return null;
        if (fileHandles[filename]) return fileHandles[filename];
        try {
            const handle = await dirHandle.getFileHandle(filename);
            fileHandles[filename] = handle;
            return handle;
        } catch (e) {
            try {
                const handle = await dirHandle.getFileHandle(filename, { create: true });
                fileHandles[filename] = handle;
                return handle;
            } catch (e2) {
                return null;
            }
        }
    }

    async function writeFileViaAPI(filename, data) {
        if (!hasFileSystemAccess) return false;
        if (!dirHandle) {
            const granted = await requestDirectoryAccess();
            if (!granted) return false;
        }
        try {
            const handle = await getFileHandle(filename);
            if (!handle) return false;
            const writable = await handle.createWritable();
            await writable.write(JSON.stringify(data, null, 2));
            await writable.close();
            return true;
        } catch (e) {
            console.warn('[DB] File write error:', e.message);
            return false;
        }
    }

    function getFileName(key) {
        const map = {
            'ars_flights': 'flights.json',
            'ars_bookings': 'bookings.json',
            'ars_passengers': 'passengers.json',
            'ars_revenue': 'revenue.json',
            'ars_notifications': 'notifications.json'
        };
        return map[key] || key.replace('ars_', '') + '.json';
    }

    // =============================================
    // READ — ALWAYS from JSON file (fresh)
    // Falls back to localStorage only if file missing
    // =============================================
    async function getItem(key) {
        // 1. Check memory cache (populated from files on init)
        if (memoryCache[key] !== undefined) {
            return memoryCache[key];
        }

        // 2. Fetch fresh from JSON file
        const name = key.replace('ars_', '');
        const path = FILE_PATHS[name] || ('data/' + name + '.json');
        const fileData = await fetchJSON(path);
        if (fileData !== null) {
            memoryCache[key] = fileData;
            return fileData;
        }

        // 3. Fallback: localStorage (only if file doesn't exist)
        try {
            const lsData = localStorage.getItem(key);
            if (lsData) {
                const parsed = JSON.parse(lsData);
                memoryCache[key] = parsed;
                return parsed;
            }
        } catch (e) { /* ignore */ }

        return null;
    }

    // =============================================
    // WRITE — always to localStorage + try JSON file
    // =============================================
    async function setItem(key, data) {
        // Update memory cache
        memoryCache[key] = data;

        // Always write to localStorage (synchronous fallback)
        try {
            localStorage.setItem(key, JSON.stringify(data));
        } catch (e) {
            console.warn('[DB] localStorage write error:', e.message);
        }

        // Try to write to JSON file via FS API
        const filename = getFileName(key);
        return await writeFileViaAPI(filename, data);
    }

    // =============================================
    // REMOVE / CLEAR
    // =============================================
    async function removeItem(key) {
        delete memoryCache[key];
        try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
        return true;
    }

    async function clearAll() {
        memoryCache = {};
        Object.values(KEYS).forEach(function (key) {
            try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
        });
        return true;
    }

    async function getAllKeys() {
        return Object.values(KEYS);
    }

    // =============================================
    // RELOAD — Fresh fetch of all JSON files
    // =============================================
    async function reloadFromFiles() {
        memoryCache = {};
        let loaded = 0;

        for (const [name, path] of Object.entries(FILE_PATHS)) {
            const key = KEYS[name];
            const data = await fetchJSON(path);
            if (data !== null) {
                memoryCache[key] = data;
                loaded++;
            }
        }

        console.log('[DB] Reloaded ' + loaded + ' datasets from JSON files');
        return loaded;
    }

    async function syncToFiles() {
        if (!hasFileSystemAccess) return false;
        const granted = await requestDirectoryAccess();
        if (!granted) return false;

        let written = 0;
        for (const [name, key] of Object.entries(KEYS)) {
            const data = memoryCache[key];
            if (data !== undefined && data !== null) {
                const filename = name + '.json';
                const ok = await writeFileViaAPI(filename, data);
                if (ok) written++;
            }
        }

        console.log('[DB] Synced ' + written + ' files');
        return true;
    }

    // =============================================
    // SEED DATA
    // =============================================
    function generateSeeds(totalSeats) {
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
                seats.push({ seatNo: seatNo, type: type, status: 'available', isEmergency: isEmergency, row: row, col: col });
                count++;
            }
        }
        return seats;
    }

    function getSeedFlights() {
        const today = new Date();
        const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1);
        const dayAfter = new Date(today); dayAfter.setDate(dayAfter.getDate() + 2);
        const nextWeek = new Date(today); nextWeek.setDate(nextWeek.getDate() + 7);
        const fd = (d) => d.toISOString().split('T')[0];

        return [
            { flightId: 'ARS-1001', airline: 'SkyWings Airlines', departure: 'New York (JFK)', destination: 'London (LHR)', departureDate: fd(tomorrow), departureTime: '08:00', arrivalTime: '20:00', duration: '12h 00m', gate: 'A12', aircraft: 'Boeing 777-300ER', totalSeats: 300, availableSeats: 250, ticketPrice: 45000, status: 'Scheduled', seats: generateSeeds(300) },
            { flightId: 'ARS-1002', airline: 'SkyWings Airlines', departure: 'London (LHR)', destination: 'Dubai (DXB)', departureDate: fd(tomorrow), departureTime: '14:30', arrivalTime: '23:45', duration: '9h 15m', gate: 'B7', aircraft: 'Airbus A380', totalSeats: 400, availableSeats: 320, ticketPrice: 38000, status: 'Scheduled', seats: generateSeeds(400) },
            { flightId: 'ARS-1003', airline: 'Global Airways', departure: 'Dubai (DXB)', destination: 'Tokyo (NRT)', departureDate: fd(dayAfter), departureTime: '02:00', arrivalTime: '17:30', duration: '15h 30m', gate: 'C3', aircraft: 'Boeing 787 Dreamliner', totalSeats: 250, availableSeats: 180, ticketPrice: 52000, status: 'Scheduled', seats: generateSeeds(250) },
            { flightId: 'ARS-1004', airline: 'Global Airways', departure: 'Tokyo (NRT)', destination: 'Sydney (SYD)', departureDate: fd(dayAfter), departureTime: '21:00', arrivalTime: '08:30', duration: '11h 30m', gate: 'D5', aircraft: 'Airbus A350', totalSeats: 320, availableSeats: 290, ticketPrice: 48000, status: 'Boarding', seats: generateSeeds(320) },
            { flightId: 'ARS-1005', airline: 'EuroFlight', departure: 'Paris (CDG)', destination: 'New York (JFK)', departureDate: fd(today), departureTime: '10:00', arrivalTime: '13:00', duration: '8h 00m', gate: 'E2', aircraft: 'Boeing 777-200', totalSeats: 280, availableSeats: 45, ticketPrice: 42000, status: 'Delayed', seats: generateSeeds(280) },
            { flightId: 'ARS-1006', airline: 'SkyWings Airlines', departure: 'Istanbul (IST)', destination: 'Paris (CDG)', departureDate: fd(today), departureTime: '06:00', arrivalTime: '08:30', duration: '3h 30m', gate: 'F1', aircraft: 'Airbus A320', totalSeats: 180, availableSeats: 25, ticketPrice: 15000, status: 'Departed', seats: generateSeeds(180) },
            { flightId: 'ARS-1007', airline: 'AsiaConnect', departure: 'Karachi (KHI)', destination: 'Istanbul (IST)', departureDate: fd(nextWeek), departureTime: '23:00', arrivalTime: '03:30', duration: '5h 30m', gate: 'G4', aircraft: 'Airbus A330', totalSeats: 260, availableSeats: 200, ticketPrice: 28000, status: 'Scheduled', seats: generateSeeds(260) },
            { flightId: 'ARS-1008', airline: 'AsiaConnect', departure: 'Lahore (LHE)', destination: 'Dubai (DXB)', departureDate: fd(nextWeek), departureTime: '20:00', arrivalTime: '22:00', duration: '3h 00m', gate: 'H2', aircraft: 'Boeing 737-800', totalSeats: 160, availableSeats: 120, ticketPrice: 18000, status: 'Scheduled', seats: generateSeeds(160) },
            { flightId: 'ARS-1009', airline: 'EuroFlight', departure: 'London (LHR)', destination: 'Paris (CDG)', departureDate: fd(tomorrow), departureTime: '07:00', arrivalTime: '09:00', duration: '2h 00m', gate: 'A1', aircraft: 'Airbus A319', totalSeats: 140, availableSeats: 90, ticketPrice: 12000, status: 'Scheduled', seats: generateSeeds(140) },
            { flightId: 'ARS-1010', airline: 'Global Airways', departure: 'New York (JFK)', destination: 'Tokyo (NRT)', departureDate: fd(nextWeek), departureTime: '11:00', arrivalTime: '14:30', duration: '14h 30m', gate: 'K9', aircraft: 'Boeing 787-9', totalSeats: 290, availableSeats: 260, ticketPrice: 55000, status: 'Scheduled', seats: generateSeeds(290) }
        ];
    }

    // =============================================
    // INIT — Fetch ALL JSON files fresh into memory
    // =============================================
    async function initialize() {
        let hasData = false;

        // Fetch every JSON file fresh
        for (const [name, path] of Object.entries(FILE_PATHS)) {
            const key = KEYS[name];
            const data = await fetchJSON(path);
            if (data !== null) {
                memoryCache[key] = data;
                // Also update localStorage for write fallback
                try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { /* ignore */ }
                hasData = true;
                console.log('[DB] Loaded ' + path);
            }
        }

        // If no JSON files exist, seed from defaults
        if (!hasData) {
            console.log('[DB] No JSON files found. Seeding defaults...');
            const seedFlights = getSeedFlights();
            memoryCache[KEYS.flights] = seedFlights;
            try { localStorage.setItem(KEYS.flights, JSON.stringify(seedFlights)); } catch (e) { /* ignore */ }

            memoryCache[KEYS.bookings] = [];
            try { localStorage.setItem(KEYS.bookings, '[]'); } catch (e) { /* ignore */ }

            memoryCache[KEYS.passengers] = [];
            try { localStorage.setItem(KEYS.passengers, '[]'); } catch (e) { /* ignore */ }

            memoryCache[KEYS.revenue] = { total: 0, transactions: [] };
            try { localStorage.setItem(KEYS.revenue, JSON.stringify({ total: 0, transactions: [] })); } catch (e) { /* ignore */ }

            memoryCache[KEYS.notifications] = [];
            try { localStorage.setItem(KEYS.notifications, '[]'); } catch (e) { /* ignore */ }
        }

        console.log('[DB] Ready. Data source: JSON files (fresh)');
        return true;
    }

    // =============================================
    // INFO / EXPORT / IMPORT
    // =============================================
    async function getDatabaseInfo() {
        const info = {
            engine: 'JSON File System',
            fsApi: hasFileSystemAccess ? 'Available' : 'Not Available',
            directoryAccess: dirHandle !== null,
            memoryCache: {},
            keys: {}
        };
        for (const [label, key] of Object.entries(KEYS)) {
            const data = memoryCache[key];
            info.keys[label] = {
                inMemory: memoryCache[key] !== undefined,
                filePath: FILE_PATHS[label] || ('data/' + label + '.json'),
                size: data ? new Blob([JSON.stringify(data)]).size : 0,
                records: Array.isArray(data) ? data.length : (data && typeof data === 'object' ? Object.keys(data).length : 0)
            };
        }
        return info;
    }

    async function getDatabaseSize() {
        let totalSize = 0;
        for (const key of Object.values(KEYS)) {
            const data = memoryCache[key];
            if (data) totalSize += new Blob([JSON.stringify(data)]).size;
        }
        return totalSize;
    }

    async function exportDatabase() {
        const exportData = {};
        for (const [label, key] of Object.entries(KEYS)) {
            const data = memoryCache[key];
            if (data) exportData[label] = JSON.parse(JSON.stringify(data));
        }
        exportData._exportedAt = new Date().toISOString();
        exportData._version = 2;
        return exportData;
    }

    async function importDatabase(exportData) {
        if (!exportData || typeof exportData !== 'object') return false;
        const keyMap = { flights: 'ars_flights', bookings: 'ars_bookings', passengers: 'ars_passengers', revenue: 'ars_revenue', notifications: 'ars_notifications' };
        for (const [name, key] of Object.entries(keyMap)) {
            if (exportData[name] !== undefined) {
                await setItem(key, exportData[name]);
            }
        }
        return true;
    }

    // =============================================
    // PUBLIC API
    // =============================================
    return {
        getItem,         // Read from memory cache (populated fresh from JSON files)
        setItem,         // Write to memory + localStorage + try JSON file
        removeItem,
        clearAll,
        getAllKeys,
        reloadFromFiles, // Re-fetch all JSON files fresh
        syncToFiles,     // Write all memory to JSON files via FS API
        requestDirectoryAccess,
        initialize,
        getDatabaseInfo,
        getDatabaseSize,
        exportDatabase,
        importDatabase,
        KEYS: KEYS,
        FILE_PATHS: FILE_PATHS,
        getSeedFlights,
        generateSeeds
    };
})();
