/* =============================================
   AIRLINE RESERVATION SYSTEM - Booking Module
   ============================================= */

const Booking = (function () {
    'use strict';

    let currentStep = 1;
    let selectedFlight = null;
    let selectedSeats = [];
    let formData = {};
    const totalSteps = 4;

    function init() {
        loadFlights();
        setupEvents();
        checkUrlParams();
    }

    function loadFlights() {
        const flights = Storage.getFlights();
        const select = document.getElementById('b_flight');
        if (!select) return;

        let html = '<option value="">Select a flight</option>';
        flights.forEach(f => {
            html += `<option value="${f.flightId}">${f.flightId} - ${f.departure} → ${f.destination} (${App.formatDate(f.departureDate)} - ${App.formatTime(f.departureTime)})</option>`;
        });
        select.innerHTML = html;
    }

    function setupEvents() {
        // Next/Previous step buttons
        document.querySelectorAll('.btn-next').forEach(btn => {
            btn.addEventListener('click', function () {
                goToNextStep();
            });
        });

        document.querySelectorAll('.btn-prev').forEach(btn => {
            btn.addEventListener('click', function () {
                goToPrevStep();
            });
        });

        // Flight selection change
        const flightSelect = document.getElementById('b_flight');
        if (flightSelect) {
            flightSelect.addEventListener('change', function () {
                const flightId = this.value;
                if (flightId) {
                    selectedFlight = Storage.getFlight(flightId);
                    updateBillingPreview();
                } else {
                    selectedFlight = null;
                }
            });
        }

        // Passenger count change
        const passengerCount = document.getElementById('b_passengers');
        if (passengerCount) {
            passengerCount.addEventListener('change', function () {
                updateBillingPreview();
            });
        }

        // Extra charges changes
        document.querySelectorAll('.extra-charge').forEach(input => {
            input.addEventListener('change', updateBillingPreview);
            input.addEventListener('keyup', updateBillingPreview);
        });

        // Confirm booking
        const confirmBtn = document.getElementById('confirmBookingBtn');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', confirmBooking);
        }

        // New booking
        const newBookingBtn = document.getElementById('newBookingBtn');
        if (newBookingBtn) {
            newBookingBtn.addEventListener('click', function () {
                window.location.href = 'booking.html';
            });
        }
    }

    function checkUrlParams() {
        const params = App.getUrlParams();

        if (params.flight) {
            const flightSelect = document.getElementById('b_flight');
            if (flightSelect) {
                flightSelect.value = params.flight;
                selectedFlight = Storage.getFlight(params.flight);
                updateBillingPreview();
            }
        }

        if (params.seats) {
            selectedSeats = params.seats.split(',');
            if (selectedSeats.length > 0) {
                document.getElementById('b_seat').value = selectedSeats.join(', ');
            }
        }

        if (params.flight) {
            // Auto-navigate to step 2 if flight pre-selected
            setTimeout(() => {
                goToStep(2);
            }, 300);
        }
    }

    // --- Step Navigation ---
    function goToStep(step) {
        if (step < 1 || step > totalSteps) return;

        // Validate before moving forward
        if (step > currentStep) {
            if (!validateCurrentStep()) return;
        }

        currentStep = step;
        updateSteps();
        updateSections();

        if (step === 3) {
            generateBilling();
        }

        if (step === 2) {
            setFlightDetails();
        }
    }

    function goToNextStep() {
        goToStep(currentStep + 1);
    }

    function goToPrevStep() {
        goToStep(currentStep - 1);
    }

    function updateSteps() {
        document.querySelectorAll('.booking-step').forEach((el, index) => {
            const stepNum = index + 1;
            el.classList.remove('active', 'completed');
            if (stepNum === currentStep) {
                el.classList.add('active');
            } else if (stepNum < currentStep) {
                el.classList.add('completed');
            }
        });
    }

    function updateSections() {
        document.querySelectorAll('.booking-section').forEach((el, index) => {
            const stepNum = index + 1;
            el.classList.toggle('active', stepNum === currentStep);
        });
    }

    function validateCurrentStep() {
        if (currentStep === 1) {
            return validateStep1();
        }
        if (currentStep === 2) {
            return validateStep2();
        }
        if (currentStep === 3) {
            return true; // Just review
        }
        return true;
    }

    // --- Step 1: Flight Selection ---
    function validateStep1() {
        const flight = document.getElementById('b_flight').value;
        const seat = document.getElementById('b_seat').value;
        const passengers = document.getElementById('b_passengers').value;

        if (!flight) {
            App.showToast('Please select a flight', 'error');
            return false;
        }
        if (!seat) {
            App.showToast('Please select a seat', 'error');
            return false;
        }
        if (!passengers || passengers < 1) {
            App.showToast('Please select number of passengers', 'error');
            return false;
        }

        formData.flightNumber = flight;
        formData.seatNumber = seat;
        formData.passengers = parseInt(passengers);

        // Validate passenger count vs seats selected
        const seatCount = selectedSeats.length > 0 ? selectedSeats.length : 1;
        if (parseInt(passengers) !== seatCount) {
            App.showToast('Number of passengers must match selected seats (' + seatCount + ')', 'warning');
            return false;
        }

        return true;
    }

    // --- Step 2: Passenger Info ---
    function validateStep2() {
        const name = document.getElementById('b_name').value.trim();
        const cnic = document.getElementById('b_cnic').value.trim();
        const phone = document.getElementById('b_phone').value.trim();
        const email = document.getElementById('b_email').value.trim();
        const gender = document.getElementById('b_gender').value;
        const dob = document.getElementById('b_dob').value;
        const departure = document.getElementById('b_departure').value.trim();
        const destination = document.getElementById('b_destination').value.trim();
        const travelClass = document.getElementById('b_class').value;
        const travelDate = document.getElementById('b_travelDate').value;

        if (!name || !cnic || !phone || !email || !gender || !dob || !departure || !destination || !travelClass || !travelDate) {
            App.showToast('Please fill in all passenger details', 'error');
            return false;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            App.showToast('Please enter a valid email address', 'error');
            return false;
        }

        if (!/^[\d\s\+\-\(\)]{7,}$/.test(phone)) {
            App.showToast('Please enter a valid phone number', 'error');
            return false;
        }

        formData.passengerName = name;
        formData.cnic = cnic;
        formData.phone = phone;
        formData.email = email;
        formData.gender = gender;
        formData.dob = dob;
        formData.departure = departure;
        formData.destination = destination;
        formData.travelClass = travelClass;
        formData.travelDate = travelDate;

        return true;
    }

    // --- Flight Details Helper ---
    function setFlightDetails() {
        if (!selectedFlight) return;

        if (!document.getElementById('b_departure').value) {
            document.getElementById('b_departure').value = selectedFlight.departure;
        }
        if (!document.getElementById('b_destination').value) {
            document.getElementById('b_destination').value = selectedFlight.destination;
        }
        if (!document.getElementById('b_travelDate').value) {
            document.getElementById('b_travelDate').value = selectedFlight.departureDate;
        }

        // Set min date for travel date
        document.getElementById('b_travelDate').min = new Date().toISOString().split('T')[0];
    }

    // --- Billing Preview (Step 1) ---
    function updateBillingPreview() {
        const container = document.getElementById('billingPreview');
        if (!container) return;

        if (!selectedFlight) {
            container.innerHTML = '<p style="color: var(--text-light);">Select a flight to see pricing</p>';
            return;
        }

        const passengers = parseInt(document.getElementById('b_passengers').value) || 1;
        const baseFare = selectedFlight.ticketPrice * passengers;

        container.innerHTML = `
            <div class="billing-row">
                <span class="label">Base Fare (${passengers} × ${App.formatCurrencyUSD(selectedFlight.ticketPrice)})</span>
                <span class="value">${App.formatCurrencyUSD(baseFare)}</span>
            </div>
            <div class="billing-row">
                <span class="label">Airport Tax</span>
                <span class="value">${App.formatCurrencyUSD(3000)}</span>
            </div>
            <div class="billing-row">
                <span class="label">Service Charges</span>
                <span class="value">${App.formatCurrencyUSD(500)}</span>
            </div>
            <div class="billing-row total">
                <span>Estimated Total</span>
                <span>${App.formatCurrencyUSD(baseFare + 3500)}</span>
            </div>
        `;
    }

    // --- Step 3: Generate Full Billing ---
    function generateBilling() {
        if (!selectedFlight) return;

        const baseFare = selectedFlight.ticketPrice * formData.passengers;
        const extraBaggage = parseInt(document.getElementById('charge_baggage').value) || 0;
        const seatUpgrade = parseInt(document.getElementById('charge_seat').value) || 0;
        const mealSelection = parseInt(document.getElementById('charge_meal').value) || 0;
        const airportTax = 3000;
        const serviceCharges = 500;
        const discount = parseInt(document.getElementById('charge_discount').value) || 0;

        const subtotal = baseFare + extraBaggage + seatUpgrade + mealSelection;
        const taxes = airportTax + serviceCharges;
        const grandTotal = subtotal + taxes - discount;

        formData.baseFare = baseFare;
        formData.extraBaggage = extraBaggage;
        formData.seatUpgrade = seatUpgrade;
        formData.mealSelection = mealSelection;
        formData.airportTax = airportTax;
        formData.serviceCharges = serviceCharges;
        formData.discount = discount;
        formData.grandTotal = grandTotal;

        // Display billing summary
        document.getElementById('bill_baseFare').textContent = App.formatCurrencyUSD(baseFare);
        document.getElementById('bill_baggage').textContent = App.formatCurrencyUSD(extraBaggage);
        document.getElementById('bill_seatUpgrade').textContent = App.formatCurrencyUSD(seatUpgrade);
        document.getElementById('bill_meal').textContent = App.formatCurrencyUSD(mealSelection);
        document.getElementById('bill_airportTax').textContent = App.formatCurrencyUSD(airportTax);
        document.getElementById('bill_serviceCharges').textContent = App.formatCurrencyUSD(serviceCharges);
        document.getElementById('bill_discount').textContent = discount > 0 ? '-' + App.formatCurrencyUSD(discount) : App.formatCurrencyUSD(0);
        document.getElementById('bill_grandTotal').textContent = App.formatCurrencyUSD(grandTotal);

        // Update review details
        document.getElementById('review_flight').textContent = selectedFlight.flightId + ' - ' + selectedFlight.airline;
        document.getElementById('review_route').textContent = formData.departure + ' → ' + formData.destination;
        document.getElementById('review_date').textContent = App.formatDate(formData.travelDate) + ' at ' + App.formatTime(selectedFlight.departureTime);
        document.getElementById('review_passenger').textContent = formData.passengerName;
        document.getElementById('review_seat').textContent = formData.seatNumber;
        document.getElementById('review_class').textContent = formData.travelClass;
        document.getElementById('review_total').textContent = App.formatCurrencyUSD(grandTotal);
    }

    // --- Step 4: Confirm Booking ---
    function confirmBooking() {
        const bookingData = {
            ...formData,
            flightNumber: formData.flightNumber,
            passengerName: formData.passengerName,
            seatNumber: selectedSeats.length > 0 ? selectedSeats.join(', ') : formData.seatNumber
        };

        const booking = Storage.createBooking(bookingData);
        if (booking) {
            // Add passenger record
            Storage.addPassenger({
                fullName: formData.passengerName,
                passport: formData.cnic,
                phone: formData.phone,
                email: formData.email,
                address: '',
                flightNumber: formData.flightNumber,
                seatNumber: booking.seatNumber,
                bookingId: booking.bookingId,
                bookingStatus: 'Confirmed'
            });

            // Display confirmation
            document.getElementById('confirm_bookingId').textContent = booking.bookingId;
            document.getElementById('confirm_flight').textContent = selectedFlight.flightId + ' - ' + selectedFlight.airline;
            document.getElementById('confirm_route').textContent = formData.departure + ' → ' + formData.destination;
            document.getElementById('confirm_date').textContent = App.formatDate(formData.travelDate);
            document.getElementById('confirm_time').textContent = App.formatTime(selectedFlight.departureTime);
            document.getElementById('confirm_passenger').textContent = formData.passengerName;
            document.getElementById('confirm_seat').textContent = booking.seatNumber;
            document.getElementById('confirm_class').textContent = formData.travelClass;
            document.getElementById('confirm_total').textContent = App.formatCurrencyUSD(formData.grandTotal);
            document.getElementById('confirm_gate').textContent = selectedFlight.gate;

            // Links
            document.getElementById('link_toTicket').href = 'ticket.html?booking=' + booking.bookingId;
            document.getElementById('link_toPassengers').href = 'passengers.html?search=' + encodeURIComponent(formData.passengerName);

            goToStep(4);
            App.addNotification('Booking ' + booking.bookingId + ' confirmed successfully!', 'success');
        } else {
            App.showToast('Failed to create booking. Please try again.', 'error');
        }
    }

    return {
        init,
        goToStep,
        goToNextStep,
        goToPrevStep
    };
})();

document.addEventListener('DOMContentLoaded', Booking.init);
