'use client';
import { sortLatestFirst } from '@/utils/tableConfig';
import { filterBySearch } from '@/utils/searchFilter';

import React, { useState, useEffect } from 'react';
import {
    Stack,
    Button,
    Typography,
    Card,
    Box,
    IconButton,
    MenuItem,
    Popover,
    Select as MuiSelect,
    FormControl,
} from '@mui/material';
import {
    Add,
    Delete,
    MoreVert,
    Edit,
    Visibility,
    EventAvailable,
    Person,
    Payment,
} from '@mui/icons-material';
import { DataGrid, GridRenderCellParams } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import Badge from '@/components/ui/badge/Badge';
import Select from '@/components/form/Select';
import AddGuestBookings from '@/components/guest/addBooking';
import DeleteBooking from '@/components/guest/deleteBooking';
import moment from 'moment';
import Link from 'next/link';
import { getBooking, updateBookingStatus } from '@/services/bookingService';
import AssignSlotToGuest from '@/components/guest/assignSlotToGuest';
import AssignCaddy from '@/components/tee-time-management/assignCaddy';
import AddPayment from '@/components/payment/addPayment';
import { toast } from 'react-toastify';

interface Guest {
    _id: string;
    name: string;
    email: string;
    course: { _id: string; name: string };
    groupSize: number;
    dateTime: string;
    customerId: {
        _id: string;
        name: string;
        email: string;
        phone: string;
        role: string;
        startDate: string;
    };
    role: string;
    slotIds: { start: string; end: string }[];
    bookingStatus: string;
    caddyCart?: boolean;
    caddyId?: string;
    paymentStatus?: string;
    createdAt?: string;
    isDeleted?: boolean;
}

export default function GuestManagement() {
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [open, setOpen] = useState(false);
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<Guest | undefined>(undefined);
    const [openDelete, setOpenDelete] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [guests, setGuests] = useState<Guest[]>([]);
    const [search, setSearch] = useState('');
    const [openAssignSlot, setOpenAssignSlot] = useState(false);
    const [slotsAvailable, setSlotsAvailable] = useState<boolean | null>(null);
    const [openAssignCaddy, setOpenAssignCaddy] = useState(false);
    const [openPayment, setOpenPayment] = useState(false);
    const [bookingStatusFilter, setBookingStatusFilter] = useState('all');

    const bookingStatusFilterOptions = [
        { value: 'all', label: 'All Status' },
        { value: 'pending', label: 'Pending' },
        { value: 'confirmed', label: 'Confirmed' },
        { value: 'canceled', label: 'Cancelled' },
        { value: 'completed', label: 'Completed' },
    ];

    const rowStatusOptions = [
        { value: 'pending', label: 'Pending' },
        { value: 'confirmed', label: 'Confirmed' },
        { value: 'canceled', label: 'Cancelled' },
        { value: 'completed', label: 'Completed' },
    ];

    const handleStatusChange = async (bookingId: string, nextStatus: string) => {
        const previous = guests.find((g) => g._id === bookingId)?.bookingStatus;
        if (previous === nextStatus) return;

        setGuests((prev) =>
            prev.map((guest) =>
                guest._id === bookingId ? { ...guest, bookingStatus: nextStatus } : guest
            )
        );

        try {
            await updateBookingStatus(bookingId, nextStatus);
        } catch (error) {
            console.error('Error updating booking status:', error);
            setGuests((prev) =>
                prev.map((guest) =>
                    guest._id === bookingId ? { ...guest, bookingStatus: previous || 'pending' } : guest
                )
            );
            toast.error('Failed to update booking status.');
        }
    };

    const filteredGuests = filterBySearch(guests, search).filter((row) => {
        if (bookingStatusFilter === 'all') return true;
        return row.bookingStatus === bookingStatusFilter;
    });

    const rows = sortLatestFirst(filteredGuests).map((row, index) => ({
        ...row,
        sNo: index + 1,
        name: row.customerId ? row.customerId.name : row.name,
        role: row.customerId ? row.customerId.role : row.role,
        courseName: row.course?.name || '',
    }));

    const handleOpenAssignSlots = (row: Guest) => {
        setRowData(row);
        setOpenAssignSlot(true);
    };

    const handleCloseAssignSlots = () => {
        setRowData(undefined);
        setOpenAssignSlot(false);
    };

    const handleOpenAssignCaddy = (row: Guest) => {
        setSelectedId(row._id);
        setOpenAssignCaddy(true);
    };

    const handleCloseAssignCaddy = () => {
        setSelectedId(null);
        setOpenAssignCaddy(false);
    };

    const handleOpenPayment = (row: Guest) => {
        setRowData(row);
        setOpenPayment(true);
    };

    const handleClosePayment = () => {
        setRowData(undefined);
        setOpenPayment(false);
    };

    const columns = [
        { field: 'sNo', headerName: 'S.No', width: 70, sortable: false },
        {
            field: 'name',
            headerName: 'Contact Info',
            flex: 1,
            minWidth: 150,
            renderCell: (params: GridRenderCellParams) => (
                <Box display="flex" flexDirection="column">
                    <Typography variant="body2">{params.row.customerId?.name}</Typography>
                    <Typography variant="body2" color="text.secondary" fontSize="0.85rem">
                        {params.row.customerId?.phone}
                    </Typography>
                </Box>
            ),
        },
        {
            field: 'startDate',
            headerName: 'Booking Date',
            flex: 1,
            minWidth: 130,
            renderCell: (params) => {
                const dateValue =
                    params.row.createdAt ||
                    params.row.customerId?.startDate;

                if (!dateValue) return '--';

                const formattedDate = moment(dateValue).format('MMM DD, YYYY');

                return (
                    <Box
                        display="flex"
                        justifyContent="start"
                        alignItems="center"
                        width="100%"
                        height="100%"
                    >
                        <Typography variant="body2" sx={{ textAlign: 'center' }}>
                            {formattedDate}
                        </Typography>
                    </Box>
                );
            },
        },
        {
            field: 'slotIds',
            headerName: 'Slot Time',
            flex: 1,
            minWidth: 120,
            renderCell: (params) => {
                const slots = params.row.slotIds;
                if (!slots || slots.length === 0) return '--';

                const slot = slots[0];
                const startTime = moment(slot.start, 'YYYY-MM-DD HH:mm').format('hh:mm A');
                const endTime = moment(slot.end, 'YYYY-MM-DD HH:mm').format('hh:mm A');

                return (
                    <Box
                        display="flex"
                        justifyContent="start"
                        alignItems="center"
                        width="100%"
                        height="100%"
                    >
                        <Typography variant="body2">
                            {`${startTime} -`} {`${endTime}`}
                        </Typography>
                    </Box>
                );
            },
        },
        {
            field: 'bookingStatus',
            headerName: 'Booking Status',
            flex: 1,
            minWidth: 160,
            sortable: false,
            renderCell: (params) => {
                const status = params.row.bookingStatus || 'pending';

                const statusColorMap: Record<string, 'warning' | 'info' | 'success' | 'error' | 'light'> = {
                    pending: 'warning',
                    confirmed: 'info',
                    completed: 'success',
                    canceled: 'error',
                };

                const badgeColor = statusColorMap[status] || 'light';
                const label = status.charAt(0).toUpperCase() + status.slice(1);

                return (
                    <FormControl size="small" fullWidth sx={{ my: 0.5 }}>
                        <MuiSelect
                            value={status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                                e.stopPropagation();
                                handleStatusChange(params.row._id, e.target.value as string);
                            }}
                            renderValue={() => (
                                <Badge size="sm" variant="light" color={badgeColor}>
                                    {label === 'Canceled' ? 'Cancelled' : label}
                                </Badge>
                            )}
                            sx={{
                                height: 36,
                                '& .MuiOutlinedInput-notchedOutline': {
                                    borderColor: 'transparent',
                                },
                                '&:hover .MuiOutlinedInput-notchedOutline': {
                                    borderColor: 'divider',
                                },
                                '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                                    borderColor: 'primary.main',
                                },
                                '& .MuiSelect-select': {
                                    display: 'flex',
                                    alignItems: 'center',
                                    py: 0.5,
                                },
                            }}
                        >
                            {rowStatusOptions.map((option) => (
                                <MenuItem key={option.value} value={option.value} sx={{ py: 1 }}>
                                    <Badge
                                        size="sm"
                                        variant="light"
                                        color={statusColorMap[option.value] || 'light'}
                                    >
                                        {option.label}
                                    </Badge>
                                </MenuItem>
                            ))}
                        </MuiSelect>
                    </FormControl>
                );
            },
        },
        {
            field: 'action',
            headerName: 'Actions',
            width: 100,
            sortable: false,
            renderCell: (params: GridRenderCellParams<Guest>) => {
                const isConfirmed = params.row.bookingStatus === 'confirmed';
                const canAssignCaddy = params.row.caddyCart === true;
                const isCaddyAssign = Boolean(params.row.caddyId);
                const isPaid = params.row.paymentStatus === 'paid';

                return (
                    <>
                        <IconButton onClick={(e) => handleClick(e, params.row)}>
                            <MoreVert fontSize="small" />
                        </IconButton>
                        <Popover
                            open={Boolean(anchorEl) && rowData?._id === params.row._id}
                            anchorEl={anchorEl}
                            onClose={handleClosePopover}
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                        >
                            <MenuItem onClick={() => handleOpenEdit(params.row)}>
                                <Edit fontSize="small" style={{ marginRight: 8 }} /> Edit
                            </MenuItem>
                            <MenuItem
                                component={Link}
                                href={params?.row?._id ? `/guest-bookings/${params.row._id}` : '#'}
                                sx={{ color: 'blue' }}
                            >
                                <Visibility fontSize="small" style={{ marginRight: 8 }} /> View
                            </MenuItem>
                            <MenuItem
                                disabled={isConfirmed}
                                onClick={() => {
                                    handleClosePopover();
                                    handleOpenAssignSlots(params.row);
                                }}
                            >
                                <EventAvailable fontSize="small" style={{ marginRight: 8 }} /> Assign Slot
                            </MenuItem>
                            <MenuItem
                                disabled={!canAssignCaddy || isCaddyAssign}
                                onClick={() => {
                                    handleClosePopover();
                                    handleOpenAssignCaddy(params.row);
                                }}
                            >
                                <Person fontSize="small" style={{ marginRight: 8 }} /> Assign Caddy
                            </MenuItem>
                            <MenuItem
                                disabled={isPaid}
                                onClick={() => {
                                    handleClosePopover();
                                    handleOpenPayment(params.row);
                                }}
                            >
                                <Payment fontSize="small" style={{ marginRight: 8 }} /> Make Payment
                            </MenuItem>
                            <MenuItem
                                onClick={() => {
                                    setSelectedId(params.row._id);
                                    setOpenDelete(true);
                                    handleClosePopover();
                                }}
                                sx={{ color: 'error.main' }}
                            >
                                <Delete fontSize="small" style={{ marginRight: 8 }} /> Delete
                            </MenuItem>
                        </Popover>
                    </>
                );
            },
        },
    ];

    const handleClick = (event: React.MouseEvent<HTMLElement>, row: Guest) => {
        setAnchorEl(event.currentTarget);
        setRowData(row);
    };

    const handleClosePopover = () => {
        setAnchorEl(null);
    };

    const handleOpenEdit = (row: Guest) => {
        setRowData(row);
        setOpen(true);
        handleClosePopover();
    };

    const handleOpenAdd = () => {
        setRowData(undefined);
        setOpen(true);
    };

    const handleCloseAdd = () => {
        setOpen(false);
        setRowData(undefined);
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setSelectedId(null);
        handleClosePopover();
    };

    const fetchAllBookings = async () => {
        try {
            const response = await getBooking() as unknown as Guest[];
            const filterData = response.filter(
                (data: Guest) => data?.customerId?.role === 'guest' && data?.isDeleted !== true
            );
            setGuests(filterData as Guest[]);
        } catch (error) {
            console.error('Error fetching data:', error);
        }
    };

    useEffect(() => {
        fetchAllBookings();
    }, [open, openDelete, openAssignSlot, openAssignCaddy, openPayment]);

    return (
        <>
            <AddPayment open={openPayment} handleClose={handleClosePayment} data={rowData} />
            <AssignCaddy open={openAssignCaddy} handleClose={handleCloseAssignCaddy} id={selectedId} />
            <AssignSlotToGuest
                open={openAssignSlot}
                onClose={handleCloseAssignSlots}
                data={rowData}
                onSlotsLoaded={setSlotsAvailable}
            />
            <AddGuestBookings open={open} handleClose={handleCloseAdd} data={rowData} />
            <DeleteBooking open={openDelete} handleClose={handleCloseDelete} id={selectedId || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Guest Booking Management</Typography>
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleOpenAdd}
                        disabled={slotsAvailable === false}
                        sx={{ textTransform: 'none' }}
                    >
                        New Booking
                    </Button>
                </Stack>

                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search guest bookings..."
                    endAction={
                        <Select
                            options={bookingStatusFilterOptions}
                            value={bookingStatusFilter}
                            placeholder="Booking Status"
                            onChange={(value) => {
                                setBookingStatusFilter(value);
                                setPaginationModel((prev) => ({ ...prev, page: 0 }));
                            }}
                            className="h-10"
                        />
                    }
                />
                <TableStyle>
                    <Card sx={{ width: '100%' }}>
                        <DataGrid
                            rows={rows}
                            columns={columns}
                            rowCount={rows.length}
                            pagination
                            paginationModel={paginationModel}
                            onPaginationModelChange={setPaginationModel}
                            pageSizeOptions={[10, 20, 50, 100]}
                            getRowId={(row) => row._id}
                            sx={{
                                border: 0,
                                width: '100%',
                                '& .MuiDataGrid-row': {
                                    borderBottom: '1px solid #eee',
                                },
                                '& .MuiDataGrid-columnHeaders': {
                                    backgroundColor: '#fafafa',
                                    fontWeight: 'bold',
                                },
                            }}
                        />
                    </Card>
                </TableStyle>
            </Box>
        </>
    );
}
