import { Customer, Product, Rental } from "../db/models.js";
import { populate } from "../db/populate.js";
import {
    AddedFailedMessages,
    AddedsuccessMessages,
    UpdatedsuccessMessages,
    notFound,
    DeletedsuccessMessages,
    requiredMessage,
    errorMessages,
    commonMessage,
} from "../Core/messages.js";
import { statusCodes } from "../Core/constant.js";
import { createResponse } from "../helper/responseHelper.js";

export const createRental = async (data) => {
    try {

        const product = await Product.findById(data.productId);
        if (!product) {
            return createResponse(statusCodes.NOT_FOUND, "Product not found");
        }

        const availableStock = product.totalStock - product.rentedOut;
        if (availableStock < data.quantity) {
            return createResponse(statusCodes.BAD_REQUEST, "Insufficient stock for rental");
        }

        // Mongoose cast the quantity to a number when it saved the product.
        const rentedOut = Number(product.rentedOut) + Number(data.quantity);
        await Product.updateById(product._id, {
            rentedOut,
            stock: product.totalStock - rentedOut,
        });

        const saved = await Rental.create({
            ...data,
            totalAmount: data.totalAmount,
        });
        return createResponse(statusCodes.CREATED, AddedsuccessMessages.RENTAL, saved);
    } catch (err) {
        console.error("Error creating rental:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};

export const getAllRentals = async () => {
    try {
        const rentals = await Rental.find({}, { orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
        await populate(rentals, "productId", Product, { select: "name category rentalRate" });
        await populate(rentals, "customerId", Customer, { select: "name phone email" });

        return createResponse(statusCodes.OK, commonMessage.SUCCESS, rentals);
    } catch (err) {
        console.error("Error fetching rentals:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};

export const getRentalById = async (id) => {
    try {
        const rental = await Rental.findById(id);
        await populate(rental, "productId", Product, { select: "name category rentalRate" });
        await populate(rental, "customerId", Customer, { select: "name phone email" });

        if (!rental) {
            return createResponse(statusCodes.NOT_FOUND, notFound.RENTAL);
        }

        return createResponse(statusCodes.OK, commonMessage.SUCCESS, rental);
    } catch (err) {
        console.error("Error fetching rental by ID:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};

export const returnRental = async (id, data) => {
    try {
        const rental = await Rental.findById(id);
        if (!rental) {
            return createResponse(statusCodes.NOT_FOUND, notFound.RENTAL);
        }

        if (rental.status !== "returned") {
            const product = await Product.findById(rental.productId);
            if (product) {
                await Product.updateById(product._id, {
                    stock: product.stock + rental.quantity,
                    rentedOut: product.rentedOut - rental.quantity,
                });
            }
        }

        const updatedData = { ...data, status: "returned" };
        const updated = await Rental.updateById(id, updatedData);

        return createResponse(statusCodes.OK, UpdatedsuccessMessages.RENTAL, updated);
    } catch (err) {
        console.error("Error updating rental:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};


export const cancelRental = async (id) => {
    try {
        const rental = await Rental.findById(id);
        if (!rental) {
            return createResponse(statusCodes.NOT_FOUND, "Rental not found");
        }

        if (rental.status === "returned") {
            return createResponse(statusCodes.BAD_REQUEST, "Cannot cancel a returned rental");
        }
        if (rental.status === "cancelled") {
            return createResponse(statusCodes.BAD_REQUEST, "Rental is already cancelled");
        }

        const product = await Product.findById(rental.productId);
        if (product) {
            await Product.updateById(product._id, { stock: product.stock + rental.quantity });
        }

        const cancelled = await Rental.updateById(id, { status: "cancelled" });

        return createResponse(statusCodes.OK, "Rental cancelled successfully", cancelled);
    } catch (err) {
        console.error("Error cancelling rental:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};

export const getRentalsByStatus = async (status) => {
    try {
        const rentals = await Rental.find({ status: status === undefined ? undefined : String(status) });
        await populate(rentals, "productId", Product, { select: "name category rentalRate" });
        await populate(rentals, "customerId", Customer, { select: "name phone email" });

        return createResponse(statusCodes.OK, `Rentals with status: ${status}`, rentals);
    } catch (err) {
        console.error("Error fetching rentals by status:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};

export const updateRentalStatus = async (id, status) => {
    try {
        const allowedStatuses = ["rented", "returned", "cancelled"];
        if (!allowedStatuses.includes(status)) {
            return createResponse(statusCodes.BAD_REQUEST, "Invalid rental status");
        }

        const rental = await Rental.findById(id);
        if (!rental) {
            return createResponse(statusCodes.NOT_FOUND, notFound.RENTAL);
        }

        const previousStatus = rental.status;
        if (previousStatus === status) {
            return createResponse(statusCodes.OK, UpdatedsuccessMessages.RENTAL, rental);
        }

        const product = await Product.findById(rental.productId);

        // Leaving rented → restore inventory
        if (previousStatus === "rented" && (status === "returned" || status === "cancelled")) {
            if (product) {
                const rentedOut = Math.max(0, (product.rentedOut || 0) - rental.quantity);
                await Product.updateById(product._id, {
                    rentedOut,
                    stock: product.totalStock - rentedOut,
                });
            }
        }

        // Re-opening to rented → deduct inventory again
        if (previousStatus !== "rented" && status === "rented") {
            if (!product) {
                return createResponse(statusCodes.NOT_FOUND, "Product not found");
            }
            const availableStock = product.totalStock - product.rentedOut;
            if (availableStock < rental.quantity) {
                return createResponse(statusCodes.BAD_REQUEST, "Insufficient stock for rental");
            }
            const rentedOut = product.rentedOut + rental.quantity;
            await Product.updateById(product._id, {
                rentedOut,
                stock: product.totalStock - rentedOut,
            });
        }

        const updatedRental = await Rental.updateById(id, { status });

        return createResponse(statusCodes.OK, UpdatedsuccessMessages.RENTAL, updatedRental);
    } catch (err) {
        console.error("Error updating rental status:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, errorMessages.INTERNAL_SERVER_ERROR);
    }
};

export const updateRental = async (id, data) => {
    try {
        const existing = await Rental.findById(id);
        if (!existing) {
            return createResponse(statusCodes.NOT_FOUND, "Rental not found");
        }

        const oldProduct = await Product.findById(existing.productId);
        if (!oldProduct) {
            return createResponse(statusCodes.NOT_FOUND, "Product not found");
        }

        const newProduct = await Product.findById(data.productId);
        if (!newProduct) {
            return createResponse(statusCodes.NOT_FOUND, "Product not found");
        }

        const oldQty = existing.quantity;
        const newQty = Number(data.quantity);

        // ✅ Product changed
        if (existing.productId.toString() !== data.productId.toString()) {

            // Return old qty to previous product
            const oldRentedOut = oldProduct.rentedOut - oldQty;
            await Product.updateById(oldProduct._id, {
                rentedOut: oldRentedOut,
                stock: oldProduct.totalStock - oldRentedOut,
            });

            // Check if new product has enough stock
            const availableStock = newProduct.totalStock - newProduct.rentedOut;
            if (availableStock < newQty) {
                return createResponse(statusCodes.BAD_REQUEST, "Insufficient stock for new product");
            }

            // Deduct new qty
            const newRentedOut = newProduct.rentedOut + newQty;
            await Product.updateById(newProduct._id, {
                rentedOut: newRentedOut,
                stock: newProduct.totalStock - newRentedOut,
            });

        } else {
            // ✅ Same product, only quantity changed
            const qtyDifference = newQty - oldQty;  // +increase, -decrease
            let rentedOut = oldProduct.rentedOut;

            if (qtyDifference > 0) {
                // check stock for additional qty
                const availableStock = oldProduct.totalStock - oldProduct.rentedOut;
                if (availableStock < qtyDifference) {
                    return createResponse(statusCodes.BAD_REQUEST, "Insufficient stock to increase quantity");
                }
                rentedOut += qtyDifference;
            } else if (qtyDifference < 0) {
                // reduce rentedOut for returned qty
                rentedOut += qtyDifference;
            }

            await Product.updateById(oldProduct._id, {
                rentedOut,
                stock: oldProduct.totalStock - rentedOut,
            });
        }

        // ✅ Update rental entry
        const changes = {
            productId: data.productId,
            customerId: data.customerId,
            quantity: newQty,
            rentedDate: data.rentedDate,
            returnDate: data.returnDate,
            totalAmount: data.totalAmount,
            notes: data.notes,
        };
        if (data.status) changes.status = data.status;

        const updated = await Rental.updateById(id, changes, { validate: true });
        return createResponse(statusCodes.OK, "Rental updated successfully", updated);

    } catch (err) {
        console.error("Error updating rental:", err);
        return createResponse(statusCodes.INTERNAL_SERVER_ERROR, "Internal server error");
    }
};


export const createPaymentForRental = async (id, data) => {

    try {
        const rental = await Rental.findById(id);
        if (!rental) {
            return createResponse(
                statusCodes.NOT_FOUND,
                "Rental record not found."
            );
        }

        const result = await Rental.updateById(id, { ...data, paymentStatus: "paid" });

        return createResponse(statusCodes.CREATED, "Payment processed successfully.", result);
    } catch (err) {
        console.error("Error while making payment for rental:", err);
        return createResponse(
            statusCodes.INTERNAL_SERVER_ERROR,
            errorMessages.INTERNAL_SERVER_ERROR
        );
    }
};
