/* =============================================
   AIRLINE RESERVATION SYSTEM - Cancellation Module
   ============================================= */

const Cancellation = (function () {
    'use strict';

    function init() {
        setupEvents();
    }

    function setupEvents() {
        const searchBtn = document.getElementById('searchBookingBtn');
        if (searchBtn) {
            searchBtn.addEventListener('click', searchBooking);
        }

        const searchInput = document.getElementById('cancelSearchInput');
        if (searchInput) {
            searchInput.addEventListener('keyup', function (e) {
                if (e.key === 'Enter') searchBooking();
            });
        }

        const confirmBtn = document.getElementById('confirmCancelBtn');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', cancelBooking);
        }
    }

    function searchBooking() {
        const query = document.getElementById('cancelSearchInput').value.trim();
        const resultDiv = document.getElementById('cancelResult');
        const detailsDiv = document.getElementById('bookingDetails');

        if (!query) {
            App.showToast('Please enter a Booking ID', 'error');
            return;
        }

        // Search by booking ID or any field
        let booking = Storage.getBooking(query);

        // If not found by exact ID, try searching
        if (!booking) {
            const bookings = Storage.searchBookings(query);
            if (bookings.length > 0) {
                booking = bookings[0];
            }
        }

        if (!booking) {
            resultDiv.style.display = 'block';
            resultDiv.className = 'alert alert-danger';
            resultDiv.innerHTML = '<i class="fas fa-exclamation-circle"></i> No booking found with ID: ' + query;
            detailsDiv.style.display = 'none';
            return;
        }

        if (booking.bookingStatus === 'Cancelled') {
            resultDiv.style.display = 'block';
            resultDiv.className = 'alert alert-warning';
            resultDiv.innerHTML = '<i class="fas fa-info-circle"></i> This booking has already been cancelled.';
            detailsDiv.style.display = 'block';
            renderBookingDetails(booking);
            document.getElementById('cancelActions').style.display = 'none';
            return;
        }

        resultDiv.style.display = 'none';
        detailsDiv.style.display = 'block';
        renderBookingDetails(booking);
        document.getElementById('cancelActions').style.display = 'flex';

        // Store current booking ID
        document.getElementById('cancelBookingId').value = booking.bookingId;
    }

    function renderBookingDetails(booking) {
        const flight = Storage.getFlight(booking.flightNumber);

        document.getElementById('cd_bookingId').textContent = booking.bookingId;
        document.getElementById('cd_passenger').textContent = booking.passengerName;
        document.getElementById('cd_flight').textContent = booking.flightNumber + (flight ? ' - ' + flight.airline : '');
        document.getElementById('cd_route').textContent = (booking.departure || 'N/A') + ' → ' + (booking.destination || 'N/A');
        document.getElementById('cd_date').textContent = App.formatDate(booking.travelDate || booking.bookingDate);
        document.getElementById('cd_seat').textContent = booking.seatNumber;
        document.getElementById('cd_class').textContent = booking.travelClass || 'Economy';
        document.getElementById('cd_status').innerHTML = `<span class="status-badge ${booking.bookingStatus.toLowerCase()}">${booking.bookingStatus}</span>`;
        document.getElementById('cd_amount').textContent = App.formatCurrencyUSD(booking.grandTotal || 0);
    }

    function cancelBooking() {
        const bookingId = document.getElementById('cancelBookingId').value;
        if (!bookingId) return;

        if (!confirm('Are you sure you want to cancel booking ' + bookingId + '? This action cannot be undone.')) {
            return;
        }

        const result = Storage.cancelBooking(bookingId);
        if (result) {
            const resultDiv = document.getElementById('cancelResult');
            resultDiv.style.display = 'block';
            resultDiv.className = 'alert alert-success';
            resultDiv.innerHTML = '<i class="fas fa-check-circle"></i> Booking ' + bookingId + ' has been successfully cancelled. The seat has been released.';
            document.getElementById('cancelActions').style.display = 'none';

            // Update status display
            document.getElementById('cd_status').innerHTML = `<span class="status-badge cancelled">Cancelled</span>`;

            App.addNotification('Booking ' + bookingId + ' cancelled successfully', 'success');
        } else {
            App.showToast('Failed to cancel booking. Please try again.', 'error');
        }
    }

    return {
        init,
        searchBooking
    };
})();

document.addEventListener('DOMContentLoaded', Cancellation.init);
