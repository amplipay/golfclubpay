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
    Dialog,
    DialogTitle,
    DialogContent,
    Box,
    Chip
} from '@mui/material';
import { Add, Edit, Delete, MoreVert, Visibility } from '@mui/icons-material';
import AddTimeSlot from '@/components/time-slot/addTimeSlot';
import { DataGrid } from '@mui/x-data-grid';
import TableStyle from '@/components/ui/table-style';
import TableSearchCard from '@/components/common/TableSearchCard';
import { getTimeSlot } from '@/services/timeslotService';
import moment from 'moment';
import CloseIcon from '@mui/icons-material/Close';
import AssignSlotForBooking from '@/components/tee-time-management/assignSlotForBooking';
import AddTournament from '@/components/tournament/addTournament';
import { getTournament } from '@/services/tournamentService';
import Link from 'next/link';
import CancelTournament from '@/components/tournament/cancelTournament';
import AddPlayers from '@/components/players/addPlayers';
import { getPlayer } from '@/services/playersService';
import DeletePlayer from '@/components/players/deletePlayers';
import AddProduct from '@/components/pro-shop/addProduct';
import { getAllProducts } from '@/services/productService';
import DeleteProduct from '@/components/pro-shop/deleteProduct';

export default function ProductShop() {
    const [open, setOpen] = useState(false);
    const [paginationModel, setPaginationModel] = useState({ page: 0, pageSize: 10 });
    const [courses, setCourses] = useState([]);
    const [player, setPlayer] = useState([]);
    const [search, setSearch] = useState('');
    const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
    const [rowData, setRowData] = useState(null);
    const [openView, setOpenView] = useState(false);
    const [openDelete, setOpenDelete] = useState(false);
    const [selectedTimeSlotId, setSelectedTimeSlotId] = useState<string | null>(null);

    const handleOpenAdd = () => {
        setOpen(true);
    };

    const handleCloseAdd = () => {
        setOpen(false);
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

    const handleViewSlots = (rowId: string) => {
        setSelectedTimeSlotId(rowId);
        setOpenView(true);
    };

    const handleCloseViewSlots = () => {
        setOpenView(false);
    }

    const handleDelete = () => {
        setOpenDelete(true);
    };

    const handleCloseDelete = () => {
        setOpenDelete(false);
        setRowData(null);
        handleClosePopover();
    };

    const rows = sortLatestFirst(filterBySearch(player, search)).map((row, index) => ({
        ...row,
        sNo: index + 1,
    }));

    const columns = [
        { field: "sNo", headerName: "S.No", width: 70, sortable: false },
        {
            field: 'productImage',
            headerName: 'Image',
            width: 80,
            renderCell: (params) => {
                const imageUrl = params.value
                    ? `${process.env.NEXT_PUBLIC_API_IMG_URL}${params.value}`
                    : '/default-avatar.png';

                return (
                    <img
                        src={imageUrl}
                        alt="Profile"
                        style={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            objectFit: 'cover'
                        }}
                    />
                );
            }
        },
        {
            field: "name",
            headerName: "Product Name",
            flex: 1.5,
            minWidth: 160,
            renderCell: (params) => (
                <Box display="flex" alignItems="center" height="100%">
                    <Typography variant="body2">
                        {params.row.name || "-"}
                    </Typography>
                </Box>
            ),
        },

        {
            field: "category",
            headerName: "Category",
            flex: 1,
            minWidth: 110,
            renderCell: (params) => params.row.category || "-",
        },

        {
            field: "price",
            headerName: "Price ($)",
            flex: 1,
            minWidth: 100,
            renderCell: (params) => `$${params.row.price?.toLocaleString() || "0"}`,
        },

        {
            field: "costPrice",
            headerName: "Cost Price ($)",
            flex: 1,
            minWidth: 110,
            renderCell: (params) => `$${params.row.costPrice?.toLocaleString() || "0"}`,
        },

        {
            field: "rentalRate",
            headerName: "Rental Rate ($)",
            flex: 1,
            minWidth: 120,
            renderCell: (params) => `$${params.row.rentalRate?.toLocaleString() || "0"}`,
        },
        // {
        //     field: "stock",
        //     headerName: "Stock",
        //     flex: 1,
        //     renderCell: (params) => (
        //         <Box display="flex" alignItems="center" height="100%">
        //             <Typography
        //                 variant="body2"
        //                 color={params.row.stock > 0 ? "success.main" : "error.main"}
        //                 sx={{ lineHeight: 1 }}
        //             >
        //                 {params.row.stock}/   {params.row.totalStock}
        //             </Typography>
        //         </Box>
        //     ),
        // },

        {
            field: "stock",
            headerName: "Stock",
            flex: 1,
            minWidth: 90,
            renderCell: (params) => (
                <Box display="flex" alignItems="center" height="100%">
                    <Typography
                        variant="body2"
                        sx={{ lineHeight: 1, color: params.row.stock > 0 ? "success.main" : "error.main" }}
                    >
                        {params.row.stock}
                    </Typography>
                    <Typography variant="body2" sx={{ lineHeight: 1, mx: 0.5 }}>
                        /
                    </Typography>
                    <Typography variant="body2" sx={{ lineHeight: 1 }}>
                        {params.row.totalStock}
                    </Typography>
                </Box>
            ),
        },



        // {
        //     field: "status",
        //     headerName: "Status",
        //     flex: 1,
        //     renderCell: (params) => {
        //         const status = params.value;
        //         const color =
        //             status === "active"
        //                 ? "success"
        //                 : status === "inactive"
        //                     ? "error"
        //                     : "default";

        //         return (
        //             <Chip
        //                 label={status?.charAt(0).toUpperCase() + status?.slice(1) || "-"}
        //                 color={color}
        //                 size="small"
        //                 variant="outlined"
        //                 sx={{
        //                     width: "100%",
        //                     borderRadius: "5px",
        //                     textTransform: "capitalize",
        //                     fontSize: "13px",
        //                     padding: "0px",
        //                 }}
        //             />
        //         );
        //     },
        // },
        {
            field: "action",
            headerName: "Action",
            width: 80,
            sortable: false,
            renderCell: (params) => (
                <>
                    <IconButton onClick={(e) => handleClick(e, params.row)}>
                        <MoreVert fontSize="small" />
                    </IconButton>

                    <Popover
                        open={Boolean(anchorEl) && rowData?._id === params.row._id}
                        anchorEl={anchorEl}
                        onClose={handleClosePopover}
                        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                    >
                        <MenuItem onClick={handleOpenEdit}>
                            <Edit fontSize="small" sx={{ mr: 1 }} /> Edit
                        </MenuItem>
                        <MenuItem
                            component={Link}
                            href={params?.row?._id ? `/pro-shop/${params.row._id}` : "#"}
                            sx={{ color: "blue" }}
                        >
                            <Visibility fontSize="small" style={{ marginRight: 8 }} /> View
                        </MenuItem>
                        <MenuItem onClick={handleDelete} sx={{ color: "red" }}>
                            <Delete fontSize="small" sx={{ mr: 1 }} /> Delete
                        </MenuItem>
                    </Popover>
                </>
            ),
        },
    ];
    const fetchProductsData = async () => {
        try {
            const response = await getAllProducts() as any[];
            setPlayer(response);
        } catch (error) {
            console.error('Error fetching tournament:', error);
        }
    };

    useEffect(() => {
        fetchProductsData();
    }, [open, openDelete]);

    return (
        <>
            <AddProduct open={open} handleClose={handleCloseAdd} data={rowData} />
            <DeleteProduct open={openDelete} handleClose={handleCloseDelete} id={rowData?._id || ''} />
            <Box sx={{ width: '100%', minWidth: 0 }}>
                <Stack direction="row" alignItems="center" mb={3} justifyContent="space-between">
                    <Typography variant="h6">Product Management</Typography>
                    <Button variant="contained" startIcon={<Add />} onClick={handleOpenAdd} sx={{ textTransform: 'none' }}>
                            New Product
                        </Button>
                </Stack>

                
                <TableSearchCard
                    value={search}
                    onChange={(value) => {
                        setSearch(value);
                        setPaginationModel((prev) => ({ ...prev, page: 0 }));
                    }}
                    placeholder="Search products..."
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
