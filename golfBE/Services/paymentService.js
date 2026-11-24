import {
    Booking,
    Course,
    Customer,
    Employee,
    IndividualSlot,
    Payment,
} from "../db/models.js";
import { populate } from "../db/populate.js";

import {
    AddedFailedMessages,
    AddedsuccessMessages,
    UpdatedsuccessMessages,
    notFound,
    DeletedsuccessMessages,
    requiredMessage,
    errorMessages,
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";

// Create Payment
export const createPayment = async (data) => {
    try {

        const customer = await Customer.findById(data.customerId);

        if (!customer) {
            return createResponse(statusCodes.BAD_REQUEST, notFound.CUSTOMER);
        }

        const bookingId = data.bookingId;

        if (bookingId) {
            const booking = await Booking.findById(bookingId);
            if (!booking) {
                return createResponse(statusCodes.BAD_REQUEST, notFound.BOOKING);
            }

            await Booking.updateById(bookingId, { paymentStatus: "paid" });
        }


        const saved = await Payment.create(data);


        return createResponse(
            statusCodes.CREATED,
            AddedsuccessMessages.PAYMENT,
            { payment: saved }
        );

    } catch (err) {
        console.error("Payment error:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};


//Get All Payments
export const getPayments = async () => {
    try {
        const payments = await Payment.find({ isDeleted: false });
        await populate(payments, "customerId", Customer);
        await populate(payments, "bookingId", Booking);
        return createResponse(statusCodes.OK, null, payments);

    } catch (error) {
        console.error("Payment error:", error);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};


// Get Single Payment by ID
export const getPaymentById = async (id) => {
    try {
        const found = await Payment.findById(id);
        const payment = found && found.isDeleted === false ? found : null;
        await populate(payment, "customerId", Customer);
        await populate(payment, "bookingId", Booking, {
            populate: [
                { path: "course", model: Course },
                { path: "slotIds", model: IndividualSlot },
                { path: "caddyId", model: Employee },
            ],
        });

        if (!payment) {
            return createResponse(statusCodes.NOT_FOUND, notFound.PAYMENT);
        }

        return createResponse(
            statusCodes.SUCCESS,
            null,
            payment
        );

    } catch (error) {
        console.error("Payment error:", error);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};


// Update Payment
export const updatePayment = async (id, data) => {
    try {
        const existing = await Payment.findById(id);
        const payment =
            existing && existing.isDeleted === false
                ? await Payment.updateById(id, data)
                : null;

        if (!payment) {
            return createResponse(statusCodes.NOT_FOUND, notFound.PAYMENT);
        }

        return createResponse(
            statusCodes.SUCCESS,
            UpdatedsuccessMessages.PAYMENT,
            { payment }
        );

    } catch (error) {
        console.error("Payment error:", error);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};


// Delete Payment (Soft Delete)
export const deletePayment = async (id) => {
    try {
        const existing = await Payment.findById(id);
        const payment =
            existing && existing.isDeleted === false
                ? await Payment.updateById(id, { isDeleted: true })
                : null;

        if (!payment) {
            return createResponse(statusCodes.NOT_FOUND, notFound.PAYMENT);
        }

        return createResponse(
            statusCodes.SUCCESS,
            DeletedsuccessMessages.PAYMENT
        );

    } catch (error) {
        console.error("Payment error:", error);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};



