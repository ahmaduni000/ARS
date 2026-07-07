/* =============================================
   AIRLINE RESERVATION SYSTEM - Seats Module
   ============================================= */

const Seats = (function () {
    'use strict';

    let currentFlight = null;
    let selectedSeats = [];
    let flightId = null;

    function init() {
        loadFlightSelector();
        setupEvents();
        checkUrlParams();
    }

    function loadFlightSelector() {
        const flights = Storage.getFlights();
        const select = document.getElementById('seatFlightSelect');
        if (!select) return;

        let html = '<option value="">Select a flight</option>';
        flights.forEach(f => {
            html += `<option value="${f.flightId}">${f.flightId} - ${f.departure} → ${f.destination} (${f.departureDate})</option>`;
        });
        select.innerHTML = html;
    }

    function setupEvents() {
        const select = document.getElementById('seatFlightSelect');
        if (select) {
            select.addEventListener('change', function () {
                flightId = this.value;
                if (flightId) {
                    loadSeatMap(flightId);
                }
            });
        }

        // Confirm selection button
        const confirmBtn = document.getElementById('confirmSeatsBtn');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', function () {
                if (selectedSeats.length > 0) {
                    const flightId = document.getElementById('seatFlightSelect').value;
                    if (flightId) {
                        window.location.href = 'booking.html?flight=' + flightId + '&seats=' + selectedSeats.join(',');
                    }
                } else {
                    App.showToast('Please select at least one seat', 'warning');
                }
            });
        }

        // Reset selection
        const resetBtn = document.getElementById('resetSeatsBtn');
        if (resetBtn) {
            resetBtn.addEventListener('click', resetSelection);
        }
    }

    function checkUrlParams() {
        const params = App.getUrlParams();
        if (params.flight) {
            const select = document.getElementById('seatFlightSelect');
            if (select) {
                select.value = params.flight;
                flightId = params.flight;
                loadSeatMap(params.flight);
            }
        }
    }

    function loadSeatMap(flightId) {
        const flight = Storage.getFlight(flightId);
        if (!flight) {
            App.showToast('Flight not found', 'error');
            return;
        }

        currentFlight = flight;
        selectedSeats = [];
        updateSeatInfo();

        const container = document.getElementById('seatMapContainer');
        const existingSeats = document.querySelectorAll('.seat.selected');
        existingSeats.forEach(s => s.classList.remove('selected'));

        // Check if we came from booking with pre-selected seats
        const params = App.getUrlParams();
        if (params.seats) {
            selectedSeats = params.seats.split(',');
        }

        const rows = {};
        flight.seats.forEach(seat => {
            if (!rows[seat.row]) rows[seat.row] = [];
            rows[seat.row].push(seat);
        });

        // Update flight info
        document.getElementById('seatFlightInfo').innerHTML = `
            <strong>${flight.flightId}</strong> - ${flight.departure} → ${flight.destination}
            <br><small>${App.formatDate(flight.departureDate)} | ${App.formatTime(flight.departureTime)} - ${App.formatTime(flight.arrivalTime)}</small>
        `;

        let html = '<div class="aircraft-layout">';
        html += `
            <div class="aircraft-nose">
                <i class="fas fa-plane-up"></i>
                <div class="cockpit-label">COCKPIT</div>
            </div>
        `;
        html += '<div class="aircraft-body">';

        const sortedRows = Object.keys(rows).sort((a, b) => parseInt(a) - parseInt(b));
        sortedRows.forEach(rowNum => {
            const seats = rows[rowNum].sort((a, b) => a.col - b.col);
            html += '<div class="seat-row">';
            html += `<span class="row-number">${rowNum}</span>`;

            seats.forEach((seat, idx) => {
                // Add aisle spacer between C and D (index 2 and 3)
                if (idx === 3) {
                    html += '<div class="seat-spacer"></div>';
                }

                let statusClass = seat.status;
                let emergencyClass = seat.isEmergency ? 'emergency' : '';

                // Check if seat is already selected
                if (selectedSeats.includes(seat.seatNo)) {
                    statusClass = 'selected';
                }

                html += `
                    <div class="seat ${statusClass} ${seat.type} ${emergencyClass}"
                         data-seat="${seat.seatNo}"
                         onclick="Seats.toggleSeat('${seat.seatNo}')"
                         title="Seat ${seat.seatNo} (${seat.type})">
                        ${seat.seatNo}
                        <span class="seat-tooltip">${seat.seatNo} - ${seat.type.charAt(0).toUpperCase() + seat.type.slice(1)}</span>
                    </div>
                `;
            });

            html += '</div>';
        });

        html += '</div>'; // aircraft-body

        // Legend
        html += `
            <div class="seat-legend">
                <div class="legend-item"><div class="legend-box available"></div> Available</div>
                <div class="legend-item"><div class="legend-box booked"></div> Booked</div>
                <div class="legend-item"><div class="legend-box reserved"></div> Reserved</div>
                <div class="legend-item"><div class="legend-box unavailable"></div> Unavailable</div>
                <div class="legend-item"><div class="legend-box selected"></div> Selected</div>
                <div class="legend-item"><div class="legend-box emergency"></div> Emergency Exit</div>
            </div>
        `;

        html += '</div>'; // aircraft-layout
        container.innerHTML = html;

        // Update info panel
        updateSeatInfo();
        document.getElementById('seatMapSection').style.display = 'block';

        // Check for pre-selected seats
        if (selectedSeats.length > 0) {
            updateSeatInfo();
        }
    }

    function toggleSeat(seatNo) {
        if (!currentFlight) return;

        const flight = currentFlight;
        const seat = flight.seats.find(s => s.seatNo === seatNo);
        if (!seat) return;

        // Cannot toggle unavailable seats
        if (seat.status === 'booked' || seat.status === 'reserved' || seat.status === 'unavailable') {
            App.showToast('This seat is not available', 'error');
            return;
        }

        const index = selectedSeats.indexOf(seatNo);
        if (index > -1) {
            selectedSeats.splice(index, 1);
        } else {
            // Max 9 seats (per booking form limit)
            if (selectedSeats.length >= 9) {
                App.showToast('Maximum 9 seats per booking', 'warning');
                return;
            }
            selectedSeats.push(seatNo);
        }

        // Update UI
        const seatEl = document.querySelector(`.seat[data-seat="${seatNo}"]`);
        if (seatEl) {
            if (selectedSeats.includes(seatNo)) {
                seatEl.classList.remove('available');
                seatEl.classList.add('selected');
            } else {
                seatEl.classList.remove('selected');
                seatEl.classList.add('available');
            }
        }

        updateSeatInfo();
    }

    function updateSeatInfo() {
        if (!currentFlight) {
            document.getElementById('selectedSeatsList').innerHTML =
                '<div class="empty-state"><i class="fas fa-chair"></i><p>Select a flight to view seats</p></div>';
            document.getElementById('seatStats').innerHTML = '';
            return;
        }

        const flight = currentFlight;
        const totalSeats = flight.totalSeats;
        const availableSeats = flight.seats.filter(s => s.status === 'available').length;
        const bookedSeats = flight.seats.filter(s => s.status === 'booked').length;
        const reservedSeats = flight.seats.filter(s => s.status === 'reserved').length;

        document.getElementById('seatStats').innerHTML = `
            <div class="seat-info-item"><span class="label">Total Seats</span><span class="value">${totalSeats}</span></div>
            <div class="seat-info-item"><span class="label">Available</span><span class="value" style="color: var(--success);">${availableSeats}</span></div>
            <div class="seat-info-item"><span class="label">Booked</span><span class="value" style="color: var(--danger);">${bookedSeats}</span></div>
            <div class="seat-info-item"><span class="label">Reserved</span><span class="value" style="color: var(--accent);">${reservedSeats}</span></div>
            <div class="seat-info-item"><span class="label">Selected</span><span class="value" style="color: var(--primary);">${selectedSeats.length}</span></div>
        `;

        if (selectedSeats.length === 0) {
            document.getElementById('selectedSeatsList').innerHTML =
                '<p style="color: var(--text-light); font-size: 13px; text-align: center;">Click on available seats to select</p>';
        } else {
            let html = '<div style="display: flex; flex-wrap: wrap; gap: 6px;">';
            selectedSeats.forEach(s => {
                html += `<span class="status-badge confirmed" style="cursor: pointer;" onclick="Seats.toggleSeat('${s}')">${s} <i class="fas fa-times" style="margin-left: 4px; font-size: 10px;"></i></span>`;
            });
            html += '</div>';
            document.getElementById('selectedSeatsList').innerHTML = html;
        }

        // Enable/disable confirm button
        const confirmBtn = document.getElementById('confirmSeatsBtn');
        if (confirmBtn) {
            confirmBtn.disabled = selectedSeats.length === 0;
        }
    }

    function resetSelection() {
        if (!currentFlight) return;

        const seatEls = document.querySelectorAll('.seat.selected');
        seatEls.forEach(el => {
            el.classList.remove('selected');
            el.classList.add('available');
        });

        selectedSeats = [];
        updateSeatInfo();
        App.showToast('Seat selection has been reset', 'info');
    }

    function getSelectedSeats() {
        return selectedSeats;
    }

    return {
        init,
        loadSeatMap,
        toggleSeat,
        resetSelection,
        getSelectedSeats
    };
})();

document.addEventListener('DOMContentLoaded', Seats.init);
