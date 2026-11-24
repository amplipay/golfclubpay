import { Course, Member, MembershipPlan } from "../db/models.js";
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
export const createMember = async (data) => {
  try {
    let endDate = null;

    if (data.plan) {
      const plan = await MembershipPlan.findById(data.plan);

      if (!plan) {
        return createResponse(statusCodes.NOT_FOUND, notFount.PLAN);
      }

      const startDate = new Date(data.startDate);

      endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + plan.numberOfDays);
    }

    const memberData = {
      ...data,
      endDate: endDate.toISOString(),
    };

    const saved = await Member.create(memberData);

    return createResponse(
      statusCodes.CREATED,
      AddedsuccessMessages.MEMBER,
      saved
    );
  } catch (err) {
    console.error("Error creating member:", err);
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

//GET-ALL
export const getAllMembers = async () => {
  try {
    const members = await Member.find();
    await populate(members, "course", Course, { select: "name" });
    await populate(members, "plan", MembershipPlan, { select: "title" });

    return createResponse(statusCodes.OK, null, members);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

//GET-BY-ID
export const getMemberById = async (id) => {
  try {
    const member = await Member.findById(id);
    await populate(member, "course", Course, { select: "name" });
    await populate(member, "plan", MembershipPlan, { select: "title" });

    if (!member) {
      return createResponse(statusCodes.NOT_FOUND, notFount.MEMBER);
    }

    return createResponse(statusCodes.OK, commonMessage.SUCCESS, member);
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

//UPDATE
export const updateMember = async (id, updateData) => {
  try {
    const updated = await Member.updateById(id, updateData);

    if (!updated) {
      return createResponse(statusCodes.NOT_FOUND, notFount.MEMBER);
    }

    return createResponse(
      statusCodes.OK,
      UpdatedsuccessMessages.MEMBER,
      updated
    );
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};

//DELETE
export const deleteMember = async (id) => {
  try {
    const deleted = await Member.deleteById(id);

    if (!deleted) {
      return createResponse(statusCodes.NOT_FOUND, notFount.MEMBER);
    }

    return createResponse(
      statusCodes.OK,
      DeletedsuccessMessages.MEMBER,
      deleted
    );
  } catch (err) {
    return createResponse(
      statusCodes.INTERNAL_SERVER_ERROR,
      errorMessages.INTERNAL_SERVER_ERROR
    );
  }
};
