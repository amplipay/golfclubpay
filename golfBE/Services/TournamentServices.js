import { Course, Player, Tournament } from "../db/models.js";
import { populate } from "../db/populate.js";
import {
    AddedFailedMessages,
    AddedsuccessMessages,
    UpdatedsuccessMessages,
    notFound,
    DeletedsuccessMessages,
    requiredMessage,
    errorMessages,
    commonMessage
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";

export const createTournament = async (data) => {
    try {
        const saved = await Tournament.create(data);

        return createResponse(
            statusCodes.CREATED,
            AddedsuccessMessages.TOURNAMENT,
            saved
        );

    } catch (err) {
        console.error("Error creating tournament:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const getAllTournaments = async () => {
    try {
        const tournaments = await Tournament.find();
        await populate(tournaments, "course", Course);
        await populate(tournaments, "participants", Player);

        return createResponse(
            statusCodes.OK,
            commonMessage.SUCCESS,
            tournaments
        );
    } catch (err) {
        console.error("Error fetching tournaments:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const getTournamentById = async (id) => {
    try {
        const tournament = await Tournament.findById(id);
        await populate(tournament, "course", Course);
        await populate(tournament, "participants", Player);

        if (!tournament) {
            return createResponse(
                statusCodes.BAD_REQUEST,
                errorMessages.NOT_FOUND_TOURNAMENT
            );
        }

        return createResponse(
            statusCodes.OK,
            commonMessage.SUCCESS,
            tournament
        );
    } catch (err) {
        console.error("Error fetching tournament:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const updateTournament = async (id, data) => {
    try {
        const updated = await Tournament.updateById(id, data);

        if (!updated) {
            return createResponse(
                statusCodes.BAD_REQUEST,
                errorMessages.NOT_FOUND_TOURNAMENT
            );
        }

        return createResponse(
            statusCodes.OK,
            UpdatedsuccessMessages.TOURNAMENT,
            updated
        );
    } catch (err) {
        console.error("Error updating tournament:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const deleteTournament = async (id) => {
    try {
        const deleted = await Tournament.deleteById(id);

        if (!deleted) {
            return createResponse(
                statusCodes.BAD_REQUEST,
                errorMessages.NOT_FOUND_TOURNAMENT
            );
        }

        return createResponse(
            statusCodes.OK,
            DeletedsuccessMessages.TOURNAMENT,
            deleted
        );
    } catch (err) {
        console.error("Error deleting tournament:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const assignPlayerToTheTournament = async (id, data) => {
    try {
        const tournament = await Tournament.findById(id);

        if (!tournament) {
            return createResponse(
                statusCodes.BAD_REQUEST,
                notFound.TOURNAMENT
            );
        }

        const player =
            data.phone === undefined || data.phone === null
                ? null
                : await Player.findOne({ phone: String(data.phone) });

        if (!player) {
            return createResponse(
                statusCodes.BAD_REQUEST,
                notFound.NOT_FOUND_PLAYER
            );
        }

        const alreadyExists = tournament.participants.includes(player._id);

        if (alreadyExists) {
            return createResponse(
                statusCodes.CONFLICT,
                "Player is already assigned to this tournament"
            );
        }

        const participants = [...tournament.participants, player._id];
        const participantsRequired =
            tournament.participantsRequired > 0
                ? tournament.participantsRequired - 1
                : tournament.participantsRequired;

        let playerStatus = player.status;
        if (tournament.status === "planned") {
            playerStatus = "enrolled";
        } else if (tournament.status === "ongoing") {
            playerStatus = "active";
        }

        await Player.updateById(player._id, { status: playerStatus });
        const updatedTournament = await Tournament.updateById(id, {
            participants,
            participantsRequired,
        });

        return createResponse(
            statusCodes.CREATED,
            "Player assigned successfully",
            updatedTournament
        );
    } catch (err) {
        console.error("Error assigning player to tournament:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const changeTournamentStatus = async (id, newStatus) => {
    try {
        const tournament = await Tournament.findById(id);

        if (!tournament) {
            return createResponse(
                statusCodes.BAD_REQUEST,
                notFound.TOURNAMENT
            );
        }

        const updatedTournament = await Tournament.updateById(id, { status: newStatus });

        return createResponse(
            statusCodes.OK,
            UpdatedsuccessMessages.TOURNAMENT,
            updatedTournament
        );

    } catch (err) {
        console.error("Error updating tournament status:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};










