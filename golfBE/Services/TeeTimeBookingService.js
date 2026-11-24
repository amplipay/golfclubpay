import {
  Booking,
  Course,
  Customer,
  Employee,
  IndividualSlot,
  MembershipPlan,
} from "../db/models.js";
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

export const createBooking = async (data) => {
  try {
    let customerId = data.customerId;

    // Guest flow: Create customer if no customerId
    if (!customerId) {
      const existingCustomer =
        data.phone === undefined || data.phone === null
          ? null
          : await Customer.findOne({ phone: String(data.phone) });

      if (existingCustomer) {
        return createResponse(
          statusCodes.CONFLICT,
          "Phone number already exists. Please use a different phone number."
        );
      }

      const savedCustomer = await Customer.create({
        role: data.role,
        name: data.name,
        email: data.email,
        phone: data.phone,
        gender: data.gender,
        govId: data.govId,
        startDate: data.bookingDate,
      });
      customerId = savedCustomer._id;
    }


    // Get totalAmount
    let totalAmount = 0;

    const customer = await Customer.findById(customerId);

    if (customer?.role === 'member') {
      const plan = await MembershipPlan.findById(customer.plan);
      totalAmount = plan.price;
    } else {
      totalAmount = data.amount || 0;
    }

    // Step 1: Create booking
    const savedBooking = await Booking.create({
      customerId: customerId,
      course: data.course,
      groupSize: data.groupSize,
      caddyCart: data.caddyCart,
      acceptRules: data.acceptRules,
      acknowledgePolicy: data.acknowledgePolicy,
      specialInfo: data.specialInfo || "",
      paymentMode: data.paymentMode || "",
      totalAmount: totalAmount,
    });

    return createResponse(
      statusCodes.CREATED,
      AddedsuccessMessages.BOOKING || "Booking created successfully",
      savedBooking
    );
  } catch (err) {
    console.error("Error creating booking:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAllBookings = async () => {
  try {
    const bookings = await Booking.find();
    await populate(bookings, "customerId", Customer);
    await populate(bookings, "course", Course, { select: "name" });
    await populate(bookings, "slotIds", IndividualSlot);
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, bookings);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateGuestBooking = async (id, data) => {
  try {
    const booking = await Booking.findById(id);
    if (!booking) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.BOOKING || "Booking not found"
      );
    }

    const customer = await Customer.findById(booking.customerId);
    const isGuest = customer?.role === "guest";

    // Member booking update (tee-time form)
    if (!isGuest) {
      const bookingUpdate = {};

      if (data.course) {
        bookingUpdate.course = data.course;
      }
      if (data.customerId) {
        bookingUpdate.customerId = data.customerId;
      }
      if (data.caddyCart !== undefined) {
        bookingUpdate.caddyCart =
          data.caddyCart === true || data.caddyCart === "true";
      }
      if (data.specialInfo !== undefined) {
        bookingUpdate.specialInfo = data.specialInfo;
      }
      if (data.groupSize !== undefined && data.groupSize !== null && data.groupSize !== "") {
        bookingUpdate.groupSize = Number(data.groupSize);
      }

      const updatedBooking = await Booking.updateById(id, bookingUpdate);

      return createResponse(
        statusCodes.OK,
        UpdatedsuccessMessages.GUEST || "Booking updated successfully",
        updatedBooking
      );
    }

    // Guest booking update
    const customerUpdate = {};
    if (data.name !== undefined) customerUpdate.name = data.name;
    if (data.email !== undefined) customerUpdate.email = data.email;
    if (data.phone !== undefined) customerUpdate.phone = data.phone;
    if (data.govId !== undefined) customerUpdate.govId = data.govId;
    if (data.bookingDate !== undefined) customerUpdate.startDate = data.bookingDate;

    if (Object.keys(customerUpdate).length) {
      await Customer.updateById(booking.customerId, customerUpdate);
    }

    let newSlot = null;
    if (data.selectedSlot) {
      newSlot =
        typeof data.selectedSlot === "string"
          ? JSON.parse(data.selectedSlot)
          : data.selectedSlot;
    }

    if (newSlot?._id) {
      const previousSlotId = booking.slotId || booking.slotIds?.[0];
      if (previousSlotId && previousSlotId.toString() !== newSlot._id.toString()) {
        await IndividualSlot.updateById(previousSlotId, { status: "available" });
        await IndividualSlot.updateById(newSlot._id, { status: "booked" });
      }

      const bookingUpdate = {
        course: data.course
          ? data.course
          : booking.course,
        startTime: newSlot.start,
        endTime: newSlot.end,
        groupSize:
          data.groupSize !== undefined ? Number(data.groupSize) : booking.groupSize,
        caddyCart:
          data.caddyCart !== undefined
            ? data.caddyCart === true || data.caddyCart === "true"
            : booking.caddyCart,
        acceptRules:
          data.acceptRules !== undefined
            ? data.acceptRules
            : booking.acceptRules,
        acknowledgePolicy:
          data.acknowledgePolicy !== undefined
            ? data.acknowledgePolicy
            : booking.acknowledgePolicy,
        specialInfo:
          data.specialInfo !== undefined ? data.specialInfo : booking.specialInfo,
        paymentMode:
          data.paymentMode !== undefined ? data.paymentMode : booking.paymentMode,
        amount:
          data.amount !== undefined ? Number(data.amount) : booking.amount,
        slotIds: [newSlot._id],
      };

      const updatedBooking = await Booking.updateById(id, bookingUpdate);

      return createResponse(
        statusCodes.OK,
        UpdatedsuccessMessages.GUEST || "Booking updated successfully",
        updatedBooking
      );
    }

    const bookingUpdate = {
      course: data.course
        ? data.course
        : booking.course,
      groupSize:
        data.groupSize !== undefined ? Number(data.groupSize) : booking.groupSize,
      caddyCart:
        data.caddyCart !== undefined
          ? data.caddyCart === true || data.caddyCart === "true"
          : booking.caddyCart,
      specialInfo:
        data.specialInfo !== undefined ? data.specialInfo : booking.specialInfo,
      paymentMode:
        data.paymentMode !== undefined ? data.paymentMode : booking.paymentMode,
      amount: data.amount !== undefined ? Number(data.amount) : booking.amount,
    };

    const updatedBooking = await Booking.updateById(id, bookingUpdate);

    return createResponse(
      statusCodes.OK,
      UpdatedsuccessMessages.GUEST || "Booking updated successfully",
      updatedBooking
    );
  } catch (err) {
    console.error("Error while updating guest booking:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const cancelGuestBooking = async (id) => {
  try {
    const booking = await Booking.findById(id);

    if (!booking) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.BOOKING || "Booking not found"
      );
    }

    if (booking.slotIds?.length) {
      await IndividualSlot.table.updateMany({
        where: { id: { in: booking.slotIds } },
        data: { status: "available" },
      });
    }

    await Booking.deleteById(id);

    const customer = await Customer.findById(booking.customerId);
    if (customer?.role === "guest") {
      await Customer.updateById(booking.customerId, { status: "INACTIVE" });
    }

    return createResponse(
      statusCodes.OK,
      DeletedsuccessMessages.GUEST || "Booking cancelled successfully"
    );
  } catch (err) {
    console.error("Error cancelling booking:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const cancelMemberBooking = async (id) => {
  try {

  } catch (err) {
    console.error("Error creating booking:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
}

export const assignSlot = async (data) => {
  try {
    // Normalize: always work with an array
    const slots = Array.isArray(data.slot) ? data.slot : [data.slot];

    // Step 1: Validate all slots
    for (const slotItem of slots) {
      const slot = await IndividualSlot.findById(slotItem?._id);
      if (!slot) {
        return createResponse(statusCodes.NOT_FOUND, 'Slot not found');
      }
      if (slot.status === "booked") {
        return createResponse(statusCodes.BAD_REQUEST, 'Slot is already booked');
      }
    }

    // Step 2: Mark slots as booked
    await Promise.all(
      slots.map((slotItem) =>
        IndividualSlot.updateById(slotItem._id, {
          status: "booked",
          customerId: data.customerId._id,
        })
      )
    );

    // Step 3: Update booking with slotIds
    const slotIds = slots.map((s) => s._id);

    await Booking.updateById(data._id, {
      slotIds: slotIds,
      bookingType: data.bookingType,
      bookingStatus: "confirmed",
    });

    // Step 4: Ensure customer is ACTIVE
    await Customer.updateById(data.customerId._id, { status: "ACTIVE" });

    return createResponse(statusCodes.CREATED, "Slot(s) assigned successfully");
  } catch (err) {
    console.error("Error assigning slot:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getBookingDataById = async (id) => {
  try {
    const booking = await Booking.findById(id);
    await populate(booking, "course", Course, { select: "name" });
    await populate(booking, "customerId", Customer, {
      populate: [{ path: "plan", model: MembershipPlan }],
    });
    await populate(booking, "slotIds", IndividualSlot);
    await populate(booking, "caddyId", Employee, { select: "name" });
    if (!booking) {
      return createResponse(statusCodes.NOT_FOUND, notFount.BOOKING);
    }
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, booking);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateBookingSlotById = async (bookingId, previousSlotId, newSlotId) => {
  try {
    if (!previousSlotId || !newSlotId) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.SLOT || 'previousSlotId and newSlotId are required',
      );
    }

    // 1. Find booking
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.BOOKING || 'Booking not found',
      );
    }

    // 2. Free the previous slot
    await IndividualSlot.updateById(previousSlotId, { status: "available" });

    // 3. Book the new slot
    const newSlot = await IndividualSlot.findById(newSlotId);

    if (!newSlot) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.SLOT || 'New slot not found',
      );
    }
    await IndividualSlot.updateById(newSlotId, { status: "booked" });

    // 4. Update booking (replace old with new at the same position)
    const slotIds = [...booking.slotIds];
    const index = slotIds.findIndex(
      (id) => id.toString() === String(previousSlotId).toLowerCase()
    );

    if (index !== -1) {
      slotIds[index] = newSlotId; // replace at same position
    } else if (!slotIds.includes(String(newSlotId).toLowerCase())) {
      // fallback: if old slot not found, just add new one
      slotIds.push(newSlotId);
    }

    const updatedBooking = await Booking.updateById(bookingId, { slotIds });

    return createResponse(
      statusCodes.OK,
      UpdatedsuccessMessages.SLOT,
      updatedBooking
    );
  } catch (err) {
    console.error("Error in updateBookingSlotById:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const cancelBookingSlotById = async (bookingId, slotId) => {
  try {
    if (!bookingId || !slotId) {
      return createResponse(
        statusCodes.REQIRED_ENTITY,
        requiredMessage.SLOT || 'BookingId and Slot Id are required',
      );
    }

    // Step 1: Update slot status to "available"
    const slot = await IndividualSlot.findById(slotId);
    if (!slot) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.SLOT,
      );
    }

    await IndividualSlot.updateById(slotId, { status: "available", customerId: null });

    // Step 2: Remove slotId from booking.slotIds array
    const booking = await Booking.findById(bookingId);

    if (!booking) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.BOOKING,
      );
    }

    const changes = {
      slotIds: booking.slotIds.filter(
        (id) => id.toString() !== slotId.toString().toLowerCase()
      ),
    };

    // Step 3: If bookingType is "daily"
    if (booking.bookingType === "daily") {
      changes.bookingStatus = "canceled";

      // Step 3.1: Also update the related customer's status to "INACTIVE"
      if (booking.customerId) {
        await Customer.updateById(booking.customerId, { status: "INACTIVE" });
      }
    }
    await Booking.updateById(bookingId, changes);

    return createResponse(
      statusCodes.OK,
      DeletedsuccessMessages.BOOKING,
    );
  } catch (err) {
    console.error("Error in cancelBookingSlotById:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const cancelBookingOfGuest = async (bookingId, slotId) => {
  try {
    if (!bookingId || !slotId) {
      return createResponse(
        statusCodes.REQIRED_ENTITY,
        requiredMessage.SLOT || 'BookingId and Slot Id are required',
      );
    }

    // Step 1: Update slot status to "available"
    const slot = await IndividualSlot.findById(slotId);
    if (!slot) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.SLOT,
      );
    }

    await IndividualSlot.updateById(slotId, { status: "available", customerId: null });


    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.BOOKING,
      );
    }



    // Step 2: Remove slotId from booking.slotIds and update status
    await Booking.updateById(bookingId, {
      slotIds: booking.slotIds.filter(
        (id) => id.toString() !== slotId.toString().toLowerCase()
      ),
      isDeleted: true,
      bookingStatus: "canceled",
    });

    // Step 3: Update customer status to INACTIVE
    await Customer.updateById(booking.customerId, { status: "INACTIVE" });

    return createResponse(
      statusCodes.OK,
      DeletedsuccessMessages.BOOKING,
    );
  } catch (err) {
    console.error("Error in  cancel booking of guest :", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const assignCaddyToBooking = async (bookingId, caddyId) => {
  try {
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return createResponse(
        statusCodes.BAD_REQUEST,
        "Booking not found"
      );
    }

    const caddy = await Employee.findById(caddyId);

    if (!caddy) {
      return createResponse(
        statusCodes.BAD_REQUEST,
        "Caddy not found"
      );
    }

    const updatedBooking = await Booking.updateById(bookingId, { caddyId });

    await Employee.updateById(caddyId, { availabilityStatus: "assigned" });

    return createResponse(
      statusCodes.CREATED,
      "Caddy assigned successfully",
      updatedBooking
    );

  } catch (err) {
    console.error("Error assigning caddy:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

const ALLOWED_BOOKING_STATUSES = ["pending", "confirmed", "completed", "canceled"];

export const updateBookingStatus = async (id, bookingStatus) => {
  try {
    if (!ALLOWED_BOOKING_STATUSES.includes(bookingStatus)) {
      return createResponse(
        statusCodes.BAD_REQ,
        "Invalid booking status"
      );
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return createResponse(
        statusCodes.NOT_FOUND,
        notFount.BOOKING || "Booking not found"
      );
    }

    const updatedBooking = await Booking.updateById(id, { bookingStatus });

    return createResponse(
      statusCodes.OK,
      UpdatedsuccessMessages.GUEST || "Booking status updated successfully",
      updatedBooking
    );
  } catch (err) {
    console.error("Error updating booking status:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};




















