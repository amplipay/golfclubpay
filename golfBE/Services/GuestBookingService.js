import { Booking, Course, Customer } from "../db/models.js";
import { populate } from "../db/populate.js";
import {
  AddedFailedMessages,
  AddedsuccessMessages,
  UpdatedsuccessMessages,
  notFount,
  DeletedsuccessMessages,
  requiredMessage,
  errorMessages,
  commonMessage,
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";

// CREATE
export const createGuestBooking = async (data) => {
  try {
    const saved = await Booking.create(data);
    return createResponse(
      statusCodes.CREATED,
      AddedsuccessMessages.GUEST,
      saved
    );
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAllGuestBookings = async () => {
  try {
    // The old code also asked for "memberId", which bookings don't have.
    const bookings = await Booking.find();
    await populate(bookings, "course", Course, { select: "name" });
    return createResponse(statusCodes.SUCCESS, null, bookings);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getGuestBookingById = async (id) => {
  try {
    const booking = await Booking.findById(id);
    await populate(booking, "course", Course, { select: "name" });
    await populate(booking, "customerId", Customer, { select: "name email phone status" });


    if (!booking) {
      return createResponse(statusCodes.NOT_FOUND, notFount.GUEST);
    }
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, booking);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateGuestBooking = async (id, data) => {
  try {
    const updatedBooking = await Booking.updateById(id, data);
    if (!updatedBooking) {
      return createResponse(statusCodes.NOT_FOUND, notFount.GUEST);
    }
    return createResponse(
      statusCodes.SUCCESS,
      UpdatedsuccessMessages.GUEST,
      updatedBooking
    );
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const deleteGuestBooking = async (id) => {
  try {
    const deleted = await Booking.deleteById(id);
    if (!deleted) {
      return createResponse(statusCodes.NOT_FOUND, notFount.GUEST);
    }
    return createResponse(statusCodes.OK, DeletedsuccessMessages.GUEST);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};
