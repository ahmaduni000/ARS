/* =============================================
   AIRLINE RESERVATION SYSTEM - Flights Module
   ============================================= */

const Flights = (function () {
    'use strict';

    let currentFlights = [];
    let currentFilter = 'All';

    function init() {
        loadFlights();
        setupEventListeners();
        checkUrlParams();
    }

    function loadFlights() {
        currentFlights = Storage.getFlights();
        currentFilter = 'All';
        renderFlights(currentFlights);
        updateStats();
    }

    function setupEventListeners() {
        // Search
        const searchInput = document.getElementById('flightSearch');
        if (searchInput) {
            searchInput.addEventListener('keyup', function () {
                filterFlights();
            });
        }

        // Status filter
        const statusFilter = document.getElementById('statusFilter');
        if (statusFilter) {
            statusFilter.addEventListener('change', function () {
                currentFilter = this.value;
                filterFlights();
            });
        }

        // Add flight modal
        const addBtn = document.getElementById('addFlightBtn');
        if (addBtn) {
            addBtn.addEventListener('click', function () {
                openAddModal();
            });
        }

        // Save flight
        const saveBtn = document.getElementById('saveFlightBtn');
        if (saveBtn) {
            saveBtn.addEventListener('click', saveFlight);
        }

        // Close modal
        const closeBtns = document.querySelectorAll('.modal-close, .modal-cancel');
        closeBtns.forEach(btn => {
            btn.addEventListener('click', function () {
                closeModal('flightModal');
            });
        });
    }

    function checkUrlParams() {
        const params = App.getUrlParams();
        if (params.search) {
            const searchInput = document.getElementById('flightSearch');
            if (searchInput) {
                searchInput.value = params.from || params.to || params.date || '';
            }
            // Apply filters from URL
            const flights = Storage.getFlights();
            let filtered = flights;

            if (params.from) {
                filtered = filtered.filter(f => f.departure.toLowerCase().includes(params.from.toLowerCase()));
            }
            if (params.to) {
                filtered = filtered.filter(f => f.destination.toLowerCase().includes(params.to.toLowerCase()));
            }
            if (params.date) {
                filtered = filtered.filter(f => f.departureDate === params.date);
            }

            renderFlights(filtered);
        }
    }

    function filterFlights() {
        const searchInput = document.getElementById('flightSearch');
        const query = searchInput ? searchInput.value.trim() : '';

        let filtered = Storage.getFlights();

        // Apply status filter
        if (currentFilter !== 'All') {
            filtered = filtered.filter(f => f.status === currentFilter);
        }

        // Apply search
        if (query) {
            const q = query.toLowerCase();
            filtered = filtered.filter(f =>
                f.flightId.toLowerCase().includes(q) ||
                f.airline.toLowerCase().includes(q) ||
                f.departure.toLowerCase().includes(q) ||
                f.destination.toLowerCase().includes(q) ||
                f.departureDate.includes(q)
            );
        }

        renderFlights(filtered);
    }

    function renderFlights(flights) {
        const container = document.getElementById('flightsContainer');
        if (!container) return;

        if (flights.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-plane-slash"></i>
                    <h3>No Flights Found</h3>
                    <p>Try adjusting your search or filter criteria.</p>
                </div>
            `;
            return;
        }

        let html = '<div class="flight-card-grid">';
        flights.forEach(flight => {
            const statusClass = flight.status.toLowerCase();
            html += `
                <div class="flight-card-item">
                    <div class="fc-header">
                        <div>
                            <h4>${flight.flightId}</h4>
                            <small style="color: var(--text-light);">${flight.airline}</small>
                        </div>
                        <span class="status-badge ${statusClass}">${flight.status}</span>
                    </div>
                    <div class="fc-route">
                        <div class="fc-city">
                            <div class="city-name">${flight.departure.split('(')[0].trim()}</div>
                            <div class="city-time">${App.formatTime(flight.departureTime)}</div>
                        </div>
                        <div class="fc-line">
                            <span class="fc-duration">${flight.duration}</span>
                            <i class="fas fa-plane"></i>
                        </div>
                        <div class="fc-city">
                            <div class="city-name">${flight.destination.split('(')[0].trim()}</div>
                            <div class="city-time">${App.formatTime(flight.arrivalTime)}</div>
                        </div>
                    </div>
                    <div class="fc-info">
                        <span><i class="fas fa-calendar"></i> ${App.formatDate(flight.departureDate)}</span>
                        <span><i class="fas fa-door-open"></i> Gate ${flight.gate}</span>
                        <span><i class="fas fa-chair"></i> ${flight.availableSeats}/${flight.totalSeats} Seats</span>
                        <span><i class="fas fa-tag"></i> ${flight.aircraft}</span>
                    </div>
                    <div class="fc-footer">
                        <span class="price">${App.formatCurrencyUSD(flight.ticketPrice)}</span>
                        <div style="display: flex; gap: 6px;">
                            <button class="btn btn-sm btn-primary" onclick="Flights.viewFlight('${flight.flightId}')">
                                <i class="fas fa-eye"></i>
                            </button>
                            <button class="btn btn-sm btn-accent" onclick="Flights.editFlight('${flight.flightId}')">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn btn-sm btn-danger" onclick="Flights.deleteFlight('${flight.flightId}')">
                                <i class="fas fa-trash"></i>
                            </button>
                            <a href="booking.html?flight=${flight.flightId}" class="btn btn-sm btn-success">
                                <i class="fas fa-shopping-cart"></i>
                            </a>
                        </div>
                    </div>
                </div>
            `;
        });
        html += '</div>';
        container.innerHTML = html;
    }

    function updateStats() {
        const flights = Storage.getFlights();
        document.getElementById('totalFlightsCount').textContent = flights.length;
        document.getElementById('activeFlightsCount').textContent = flights.filter(f => f.status === 'Scheduled' || f.status === 'Boarding').length;
    }

    function openAddModal() {
        document.getElementById('modalTitle').textContent = 'Add New Flight';
        document.getElementById('flightForm').reset();
        document.getElementById('flightIdInput').value = '';
        openModal('flightModal');
    }

    function viewFlight(flightId) {
        const flight = Storage.getFlight(flightId);
        if (!flight) return;

        document.getElementById('modalTitle').textContent = 'Flight Details - ' + flight.flightId;

        const detailsHtml = `
            <div class="flight-detail-grid">
                <div class="flight-detail-item">
                    <div class="label">Airline</div>
                    <div class="value">${flight.airline}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Aircraft</div>
                    <div class="value">${flight.aircraft}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Departure</div>
                    <div class="value">${flight.departure}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Destination</div>
                    <div class="value">${flight.destination}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Date</div>
                    <div class="value">${App.formatDate(flight.departureDate)}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Time</div>
                    <div class="value">${App.formatTime(flight.departureTime)} - ${App.formatTime(flight.arrivalTime)}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Duration</div>
                    <div class="value">${flight.duration}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Gate</div>
                    <div class="value">${flight.gate}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Total Seats</div>
                    <div class="value">${flight.totalSeats}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Available Seats</div>
                    <div class="value">${flight.availableSeats}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Ticket Price</div>
                    <div class="value">${App.formatCurrencyUSD(flight.ticketPrice)}</div>
                </div>
                <div class="flight-detail-item">
                    <div class="label">Status</div>
                    <div class="value"><span class="status-badge ${flight.status.toLowerCase()}">${flight.status}</span></div>
                </div>
            </div>
        `;

        document.getElementById('modalBody').innerHTML = detailsHtml;
        document.getElementById('modalFooter').innerHTML = `
            <button class="btn btn-secondary modal-close" onclick="closeModal('flightModal')">Close</button>
            <a href="booking.html?flight=${flight.flightId}" class="btn btn-accent"><i class="fas fa-shopping-cart"></i> Book Now</a>
        `;

        openModal('flightModal');
    }

    function editFlight(flightId) {
        const flight = Storage.getFlight(flightId);
        if (!flight) return;

        document.getElementById('modalTitle').textContent = 'Edit Flight - ' + flight.flightId;
        document.getElementById('flightIdInput').value = flight.flightId;
        document.getElementById('f_airline').value = flight.airline;
        document.getElementById('f_departure').value = flight.departure;
        document.getElementById('f_destination').value = flight.destination;
        document.getElementById('f_date').value = flight.departureDate;
        document.getElementById('f_departureTime').value = flight.departureTime;
        document.getElementById('f_arrivalTime').value = flight.arrivalTime;
        document.getElementById('f_duration').value = flight.duration;
        document.getElementById('f_gate').value = flight.gate;
        document.getElementById('f_aircraft').value = flight.aircraft;
        document.getElementById('f_totalSeats').value = flight.totalSeats;
        document.getElementById('f_price').value = flight.ticketPrice;
        document.getElementById('f_status').value = flight.status;

        openModal('flightModal');
    }

    function saveFlight() {
        const flightId = document.getElementById('flightIdInput').value;
        const data = {
            airline: document.getElementById('f_airline').value,
            departure: document.getElementById('f_departure').value,
            destination: document.getElementById('f_destination').value,
            departureDate: document.getElementById('f_date').value,
            departureTime: document.getElementById('f_departureTime').value,
            arrivalTime: document.getElementById('f_arrivalTime').value,
            duration: document.getElementById('f_duration').value,
            gate: document.getElementById('f_gate').value,
            aircraft: document.getElementById('f_aircraft').value,
            totalSeats: parseInt(document.getElementById('f_totalSeats').value),
            ticketPrice: parseInt(document.getElementById('f_price').value),
            status: document.getElementById('f_status').value
        };

        // Validation
        for (let key in data) {
            if (!data[key] && data[key] !== 0) {
                App.showToast('Please fill in all required fields', 'error');
                return;
            }
        }

        if (flightId) {
            // Update
            Storage.updateFlight(flightId, data);
            App.addNotification('Flight ' + flightId + ' updated successfully', 'success');
        } else {
            // Add
            const newFlight = Storage.addFlight(data);
            if (newFlight) {
                App.addNotification('Flight ' + newFlight.flightId + ' added successfully', 'success');
            }
        }

        closeModal('flightModal');
        loadFlights();
    }

    function deleteFlight(flightId) {
        if (confirm('Are you sure you want to delete flight ' + flightId + '? This action cannot be undone.')) {
            Storage.deleteFlight(flightId);
            App.addNotification('Flight ' + flightId + ' deleted', 'warning');
            loadFlights();
        }
    }

    function openModal(id) {
        document.getElementById(id).classList.add('active');
    }

    function closeModal(id) {
        document.getElementById(id).classList.remove('active');
    }

    // Public API
    return {
        init,
        loadFlights,
        viewFlight,
        editFlight,
        deleteFlight,
        closeModal
    };
})();

document.addEventListener('DOMContentLoaded', Flights.init);
