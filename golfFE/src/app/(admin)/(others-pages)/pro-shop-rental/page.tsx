'use client';
import { sortLatestFirst } from '@/utils/tableConfig';
import { filterBySearch } from '@/utils/searchFilter';

import React, { useState, useEffect } from 'react';
import {
    Stack,
    Button,
    Typography,
    Card,
    IconButton,
    Popover,
    MenuItem,
    Box,
    Select as MuiSelect,
    FormControl,
} from '@mui/material';
import { Add, Edit, MoreVert, Undo, Cancel, Paid, PaidRounded } from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import Badge from '@/components/ui/badge/Badge';
import Select from '@/components/form/Select';
import AddRental from '@/components/pro-shop-rental/addRental';
import { getAllRentals, updateRentalStatus } from '@/services/rentalProductService';
import ConfirmReturnDialog from '@/components/pro-shop-rental/returnRental';
import CancelRental from '@/components/pro-shop-rental/cancelRental';
import AddPaymentRental from '@/components/pro-shop-rental/paymentRental';
import { toast } from 'react-toastify';

type StatusColor = 'success' | 'info' | 'warning' | 'error' | 'light';

const STATUS_COLOR_MAP: Record<string, StatusColor> = {
    rented: 'info',
    returned: 'success',
    cancelled: 'error',
};

const STATUS_LABEL_MAP: Record<string, string> = {
    rented: 'Rented',
    returned: 'Returned',
    cancelled: 'Cancelled',
};

export default function ProductShopRental() {
    const [open, setOpen] = useState(false);
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [rentalData, setRentalData] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState<any>(null);
    const [openDelete, setOpenDelete] = useState(false);
    const [openReturn, setOpenReturn] = useState(false);
    const [openPayment, setOpenPayment] = useState(false);
    const [status, setStatus] = useState('all');

    const rentalStatuses = [
        { value: 'all', label: 'All Status' },
        { value: 'rented', label: 'Rented' },
        { value: 'returned', label: 'Returned' },
        { value: 'cancelled', label: 'Cancelled' },
    ];

    const rowStatusOptions = [
        { value: 'rented', label: 'Rented' },
        { value: 'returned', label: 'Returned' },
        { value: 'cancelled', label: 'Cancelled' },
    ];

    const handleStatusChange = async (rentalId: string, nextStatus: string) => {
        const previous = rentalData.find((r) => r._id === rentalId)?.status;
        if (previous === nextStatus) return;

        setRentalData((prev) =>
            prev.map((item) =>
                item._id === rentalId ? { ...item, status: nextStatus } : item
            )
        );

        try {
            await updateRentalStatus(rentalId, nextStatus);
        } catch (error) {
            console.error('Error updating rental status:', error);
            setRentalData((prev) =>
                prev.map((item) =>
                    item._id === rentalId
                        ? { ...item, status: previous || 'rented' }
                        : item
                )
            );
            toast.error('Failed to update rental status.');
        }
    };

    const handleOpenAdd = () => {
        setOpen(true);
    };

    const handleCloseAdd = () => {
        setOpen(false);
        setRowData(null);
    };

    const handleOpenReturn = () => {
        setOpenReturn(true);
    };

    const handleCloseReturn = () => {
        setOpenReturn(false);
        setRowData(null);
    };

    const handleClosePopover = () => {
        setAnchorEl(null);
    };

    const handleOpenEdit = () => {
        setOpen(true);
        handleClosePopover();
    };

    const handleClick = (event: React.MouseEvent<HTMLElement>, row: any) => {
        setAnchorEl(event.currentTarget);
        setRowData(row);
    };

    const handleDelete = () => {
        setOpenDelete(true);
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setRowData(null);
        handleClosePopover();
    };

    const handleOpenPayment = (row: any) => {
        setRowData(row);
        setOpenPayment(true);
    };

    const handleClosePayment = () => {
        setRowData(null);
        setOpenPayment(false);
    };

    const filteredRentals = filterBySearch(rentalData, search).filter((row) => {
        if (status === 'all') return true;
        return row?.status === status;
    });

    const rows = sortLatestFirst(filteredRentals).map((row, index) => ({
        ...row,
        sNo: index + 1,
    }));

    const columns = [
        { field: 'sNo', headerName: 'S.No', width: 70, sortable: false },
        {
            field: 'productInfo',
            headerName: 'Product & Rate',
            flex: 1.5,
            minWidth: 160,
            renderCell: (params: any) => {
                const name = params.row.productId?.name || '-';
                const rate = params.row.productId?.rentalRate
                    ? `$${params.row.productId.rentalRate}/day`
                    : '$0/day';

                return (
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'center',
                            py: 0.5,
                        }}
                    >
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                            {rate}
                        </Typography>
                    </Box>
                );
            },
        },
        {
            field: 'customerName',
            headerName: 'Customer Name',
            flex: 1.5,
            minWidth: 140,
            renderCell: (params: any) => params.row.customerId?.name || '-',
        },
        {
            field: 'quantity',
            headerName: 'Qty',
            width: 70,
            renderCell: (params: any) => params.row.quantity || '-',
        },
        {
            field: 'totalAmount',
            headerName: 'Total ($)',
            flex: 1,
            minWidth: 100,
            renderCell: (params: any) =>
                `$${params.row.totalAmount?.toLocaleString() || '0'}`,
        },
        {
            field: 'rentedDate',
            headerName: 'Rented On',
            flex: 1,
            minWidth: 110,
            renderCell: (params: any) =>
                new Date(params.row.rentedDate).toLocaleDateString() || '-',
        },
        {
            field: 'returnDate',
            headerName: 'Return On',
            flex: 1,
            minWidth: 110,
            renderCell: (params: any) =>
                new Date(params.row.returnDate).toLocaleDateString() || '-',
        },
        {
            field: 'status',
            headerName: 'Status',
            flex: 1,
            minWidth: 140,
            sortable: false,
            renderCell: (params: any) => {
                const current = params.row.status || 'rented';
                const badgeColor = STATUS_COLOR_MAP[current] || 'light';
                const label = STATUS_LABEL_MAP[current] || current;

                return (
                    <FormControl size="small" fullWidth sx={{ my: 0.5 }}>
                        <MuiSelect
                            value={current}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => {
                                e.stopPropagation();
                                handleStatusChange(params.row._id, e.target.value as string);
                            }}
                            renderValue={() => (
                                <Badge size="sm" variant="light" color={badgeColor}>
                                    {label}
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
                                        color={STATUS_COLOR_MAP[option.value] || 'light'}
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
            headerName: 'Action',
            width: 80,
            sortable: false,
            renderCell: (params: any) => (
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
                        <MenuItem onClick={handleOpenEdit}>
                            <Edit fontSize="small" sx={{ mr: 1 }} /> Edit
                        </MenuItem>
                        <MenuItem onClick={() => handleOpenPayment(params.row)}>
                            <PaidRounded fontSize="small" sx={{ mr: 1 }} /> Make payment
                        </MenuItem>
                        <MenuItem onClick={handleDelete} sx={{ color: 'red' }}>
                            <Cancel fontSize="small" sx={{ mr: 1 }} /> Cancel
                        </MenuItem>
                    </Popover>
                </>
            ),
        },
    ];

    const fetchRentalsData = async () => {
        try {
            const response = (await getAllRentals()) as any[];
            setRentalData(response);
        } catch (error) {
            console.error('Error fetching rentals:', error);
        }
    };

    useEffect(() => {
        fetchRentalsData();
    }, [open, openDelete, openReturn, openPayment]);

    return (
        <>
            <AddPaymentRental open={openPayment} handleClose={handleClosePayment} data={rowData} />
            <ConfirmReturnDialog open={openReturn} handleClose={handleCloseReturn} data={rowData} />
            <AddRental open={open} handleClose={handleCloseAdd} data={rowData} />
            <CancelRental open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Product Rental Management</Typography>
                    <Button
                        variant="contained"
                        startIcon={<Add />}
                        onClick={handleOpenAdd}
                        sx={{ textTransform: 'none' }}
                    >
                        New Rental
                    </Button>
                </Stack>

                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search rentals..."
                    endAction={
                        <Select
                            options={rentalStatuses}
                            value={status}
                            className="h-10"
                            placeholder="Rental Status"
                            onChange={(value) => {
                                setStatus(value);
                                setPaginationModel((prev) => ({ ...prev, page: 0 }));
                            }}
                        />
                    }
                />
                <TableStyle>
                    <Card sx={{ width: '100%' }}>
                        <DataGrid
                            rows={rows}
                            columns={columns}
                            pagination
                            paginationModel={paginationModel}
                            onPaginationModelChange={setPaginationModel}
                            pageSizeOptions={[10, 20, 50, 100]}
                            getRowId={(row) => row?._id}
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
