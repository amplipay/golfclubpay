import { Course, IndividualSlot, TimeSlot, prepareCreate, specs } from "../db/models.js";
import { populate } from "../db/populate.js";
import {
  AddedsuccessMessages,
  UpdatedsuccessMessages,
  notFount,
  DeletedsuccessMessages,
  errorMessages,
  commonMessage,
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";
import moment from "moment";

const generateSlots = (data) => {
  const startDate = moment(data.start_date, "YYYY-MM-DD");

  const totalSlotTime =
    Number(data.slot_time_hours || 0) * 60 +
    Number(data.slot_time_minutes || 0);

  const daysToGenerate = 365;
  const slots = [];

  for (let i = 0; i < daysToGenerate; i++) {
    const day = moment(startDate).add(i, "days");
    const dayOfWeek = day.day(); // 0 = Sunday, 6 = Saturday

    // pick opening/closing based on weekday/weekend
    let openingTime, closingTime, is_weekend;

    if (dayOfWeek === 0 || dayOfWeek === 6) {
      // weekend
      openingTime = data.weekend_opening_time;  // from UI
      closingTime = data.weekend_closing_time;  // from UI
      is_weekend = true;

    } else {
      // weekday
      openingTime = data.weekday_opening_time;  // from UI
      closingTime = data.weekday_closing_time;  // from UI
      is_weekend = false;
    }

    let slotStart = moment(
      `${day.format("YYYY-MM-DD")} ${openingTime}`,
      "YYYY-MM-DD HH:mm"
    );

    const slotClosingTime = moment(
      `${day.format("YYYY-MM-DD")} ${closingTime}`,
      "YYYY-MM-DD HH:mm"
    );

    while (true) {
      const slotEnd = moment(slotStart).add(totalSlotTime, "minutes");
      if (slotEnd.isAfter(slotClosingTime)) break;

      slots.push({
        start: slotStart.format("YYYY-MM-DD HH:mm"),
        end: slotEnd.format("YYYY-MM-DD HH:mm"),
        status: data.status,
        course: data.course,
        is_weekend,
      });

      slotStart = slotEnd.add(data.buffer_time, "minutes");
    }
  }

  return slots;
};

export const createSlot = async (data) => {
  try {
    const totalSlotTime =
      Number(data.slot_time_hours || 0) * 60 +
      Number(data.slot_time_minutes || 0);
      
    const newSlot = await TimeSlot.create({
      // start_date: data.start_date[0],
      start_date: Array.isArray(data.start_date) ? data.start_date[0] : data.start_date,
      course: data.course,
      slot_time_hours: data.slot_time_hours,
      slot_time_minutes: data.slot_time_minutes,
      // total_slot_time: data.total_slot_time,
      total_slot_time: totalSlotTime,
      buffer_time: data.buffer_time,
      weekday_opening_time: data.weekday_opening_time,
      weekday_closing_time: data.weekday_closing_time,
      weekend_opening_time: data.weekend_opening_time,
      weekend_closing_time: data.weekend_closing_time,
    });

    const slots = generateSlots({
      ...data,
      total_slot_time: totalSlotTime,
    });

    // await IndividualSlotModel.insertMany(slots);

    await IndividualSlot.createMany(
      slots.map(slot => ({ ...slot, timeSlotId: newSlot._id }))
    );

    return createResponse(
      statusCodes.CREATED,
      AddedsuccessMessages.SLOT,
      slots
    );
  } catch (err) {
    console.error("Error creating slot config:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAllSlots = async () => {
  try {
    const slots = await TimeSlot.find();
    await populate(slots, "course", Course, { select: "name" });
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, slots);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const deleteSlot = async (slotId) => {
  try {
    const deletedSlot = await TimeSlot.deleteById(slotId);

    if (!deletedSlot) {
      return createResponse(statusCodes.NOT_FOUND, notFount.SLOT);
    }

    return createResponse(
      statusCodes.OK,
      DeletedsuccessMessages.SLOT,
      deletedSlot
    );
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getSlotsByStartAndCourse = async (startDate, endDate, courseId) => {
  try {
    // 1. Get all slots for that course
    const allSlots = await IndividualSlot.find({ course: courseId === undefined ? undefined : String(courseId) });

    // 2. Filter by date range manually (since start/end are strings)
    const slots = allSlots.filter(slot => {
      const slotDate = new Date(slot.start.replace(" ", "T") + ":00Z");
      return (
        slotDate >= new Date(`${startDate}T00:00:00Z`) &&
        slotDate <= new Date(`${endDate}T23:59:59Z`)
      );
    });



    // The old version also loaded overlapping bookings here, but never used
    // the result (the status override was commented out), so it's dropped.
    const finalSlots = slots;



    return createResponse(statusCodes.OK, commonMessage.SUCCESS, finalSlots);
  } catch (err) {
    console.error("Error fetching slots:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const updateSlot = async (id, data) => {
  try {
    const existingSlotConfig = await TimeSlot.findById(id);


    if (!existingSlotConfig) throw new Error("Slot config not found");

    // Normalize dates so generateSlots works consistently
    const normalizedData = {
      ...data,
      start_date: Array.isArray(data.start_date) ? data.start_date : [data.start_date],
      end_date: Array.isArray(data.end_date) ? data.end_date : [data.end_date],
    };



    // Update slot configuration. Like the old Mongoose save(), fields sent as
    // undefined are cleared and the whole config must still be valid.
    // (end_date and ground_*_time are not part of the schema and are ignored.)
    const merged = {
      ...existingSlotConfig,
      start_date: normalizedData.start_date[0],
      course: normalizedData.course,
      slot_time_hours: normalizedData.slot_time_hours,
      slot_time_minutes: normalizedData.slot_time_minutes,
      total_slot_time: normalizedData.total_slot_time,
      buffer_time: normalizedData.buffer_time,
    };
    const valid = prepareCreate(specs.timeSlot, merged);
    await TimeSlot.updateById(id, valid);

    // KNOWN ISSUE carried over from the MongoDB version: the old code tried to
    // delete the previous individual slots here, but its query compared text
    // dates with a Date object and never matched anything, so old slots were
    // kept and new ones added alongside. Kept as-is to avoid changing behaviour
    // during the database move; fix separately.

    // Generate new slots
    const slots = generateSlots(data);
    await IndividualSlot.createMany(slots);

    return createResponse(statusCodes.OK, "Slot updated successfully", slots);
  } catch (err) {
    console.error("Error updating slot:", err);
    return createResponse(statusCodes.INTERNAL_SERVER_ERROR, "Internal Server Error");
  }
};

export const getAllIndividualSlots = async () => {
  try {
    const allSlots = await IndividualSlot.find();
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, allSlots);
  } catch (err) {
    console.error("Error fetching slot:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
}

export const getIndividualSlotsByDate = async (date, courseId) => {
  try {
    if (!date) {
      return res
        .status(statusCodes.BAD_REQUEST)
        .json(createResponse(statusCodes.BAD_REQUEST, "Date is required"));
    }

    // Use regex to match the date portion in `start`
    const slots = await IndividualSlot.find({
      start: { startsWith: String(date) },
      course: courseId === undefined ? undefined : String(courseId),
    });


    return createResponse(statusCodes.OK, commonMessage.SUCCESS, slots);

  } catch (err) {
    console.error("Error fetching slots:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

export const getAllIndividualSlotsByTimeSlotId = async (id) => {
  try {

    const timeSlotId = await TimeSlot.findById(id);
    if (!timeSlotId) {
      return createResponse(statusCodes.NOT_FOUND, notFount.SLOT);
    }

    const slots = await IndividualSlot.find({
      timeSlotId: timeSlotId._id
    });
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, slots);
  } catch (err) {
    console.error("Error updating slot:", err);
    return createResponse(statusCodes.INTERNAL_SERVER_ERROR, "Internal Server Error");
  }
}

export const getAllIndividualSlotsByCourseId = async (id) => {
  try {
    if (!id || id === 'undefined') {
      return createResponse(statusCodes.BAD_REQUEST, "Course ID is required");
    }
    const slots = await IndividualSlot.find({
      course: String(id)
    });
    return createResponse(statusCodes.OK, commonMessage.SUCCESS, slots);
  } catch (err) {
    console.error("Error fetching slots by course:", err);
    return createResponse(statusCodes.INTERNAL_SERVER_ERROR, "Internal Server Error");
  }
}













