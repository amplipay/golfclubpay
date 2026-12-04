import * as React from 'react';
import {
    Button,
    Grid,
    Typography,
} from '@mui/material';
import ClearIcon from '@mui/icons-material/Clear';
import { useFormik } from 'formik';
import { Modal } from '@/components/ui/modal';
import { useState, useEffect } from 'react';
import Label from '../form/Label';
import Input from '../form/input/InputField';
import DatePicker from '../form/date-picker';
import Select from '../form/Select';
import { ChevronDownIcon } from '@/icons';
import FileInput from '../form/input/FileInput';
import { getAllPlan } from '@/services/plansService';
import { getAllCourses } from '@/services/courseService';
import { addMember, updateMember } from '@/services/memberService';
import { updateCustomer } from '@/services/customerService';
import { addCustomer } from '@/services/customerService';
import * as Yup from 'yup';
import Image from 'next/image';
import { govIdPreviewUrl } from '@/utils/apiHandler';

const getValidationSchema = (isNew: boolean) => Yup.object().shape({
    name: Yup.string().required('Name is required'),
    email: Yup.string().email('Invalid email').required('Email is required'),
    phone: Yup.string()
        .matches(/^\d{10}$/, 'Phone must be 10 digits')
        .required('Phone is required'),
    dob: Yup.date().required('Date of birth is required'),
    gender: Yup.string().required('Gender is required'),
    govId: Yup.mixed().nullable(),
    plan: Yup.string().required('Plan is required'),
    startDate: Yup.date().required('Start date is required'),
    preferredTeeTime: Yup.string().required('Tee time is required'),
    profileType: Yup.string().required('Profile type is required'),
    password: isNew
        ? Yup.string().min(6, 'Password must be at least 6 characters').required('Password is required')
        : Yup.string().notRequired(),
});

interface MemberData {
    _id?: string;
    name?: string;
    email?: string;
    phone?: string;
    dob?: string;
    gender?: string;
    govId?: string;
    plan?: { _id: string };
    startDate?: string;
    preferredTeeTime?: string;
    profileType?: string;
}

interface Plan {
    _id: string;
    title: string;
    numberOfDays: number;
}

const AddMember = ({
    open,
    handleClose,
    data
}: {
    open: boolean;
    handleClose: () => void;
    data?: MemberData;
}) => {
    const [imagePreview, setImagePreview] = useState(null);
    const [loading, setLoading] = useState(false);
    const [plans, setPlans] = useState([]);
    const [courses, setCourses] = useState([]);
    const [showPassword, setShowPassword] = useState(false);
    const isNew = !data;

    const formik = useFormik({
        initialValues: {
            name: data?.name || '',
            email: data?.email || '',
            phone: data?.phone || '',
            dob: data?.dob || '',
            gender: data?.gender || '',
            govId: data?.govId || '',
            plan: data?.plan?._id || '',
            startDate: data?.startDate || '',
            preferredTeeTime: data?.preferredTeeTime || '',
            profileType: data?.profileType || '',
            password: '',
        },
        validationSchema: getValidationSchema(isNew),
        enableReinitialize: true,
        onSubmit: async (values) => {
            const formData = new FormData();

            formData.append('role', 'member');
            formData.append('name', values.name);
            formData.append('email', values.email);
            formData.append('phone', values.phone);
            formData.append('dob', values.dob);
            formData.append('gender', values.gender);
            formData.append('govId', values.govId);
            formData.append('plan', values.plan);
            formData.append('startDate', values.startDate);
            formData.append('preferredTeeTime', values.preferredTeeTime);
            formData.append('profileType', values.profileType);
            if (values.password) formData.append('password', values.password);

            setLoading(true);
            try {
                if (data) {
                    await updateCustomer(data._id, formData);
                } else {
                    await addCustomer(formData);
                }
            } catch (error) {
                console.error('Error:', error);
            }
            finally {
                setLoading(false);
                formik.resetForm();
                setImagePreview(null);
                handleClose();
            }
        }
    });


    const options = [
        { value: "male", label: "Male" },
        { value: "female", label: "Female" },
        { value: "other", label: "Other" },
    ];

    const teeTimeOptions = [
        { value: "morning", label: "Morning" },
        { value: "afternoon", label: "Afternoon" },
        { value: "evening", label: "Evening" },
    ];

    const profileTypeOptions = [
        { value: "regular", label: "Regular" },
        { value: "vip", label: "VIP" },
        { value: "junior", label: "Junior" },
        { value: "senior", label: "Senior" },
    ];

    const handleFileChange = (event) => {
        const file = event.target.files?.[0];
        if (file) {
            setImagePreview(URL.createObjectURL(file));
            formik.setFieldValue("govId", file);
        }
    };

    const fetchPlans = async () => {
        const fetchedPlans = await getAllPlan() as Plan[];
        const formattedPlans = fetchedPlans.map((plan: Plan) => ({
            value: plan._id,
            label: plan.title,
            days: plan.numberOfDays,
        }));
        setPlans(formattedPlans);
    };

    useEffect(() => {
        fetchPlans();
    }, [open]);

    useEffect(() => {
        let cancelled = false;
        if (data?.govId) {
            govIdPreviewUrl(data?.govId).then((url) => {
                if (!cancelled && url) setImagePreview(url);
            });
        }
        return () => { cancelled = true; };
    }, [data]);

    return (
        <Modal
            isOpen={open}
            onClose={handleClose}
            className="max-w-[500px] p-6 lg:p-10"
        >
            <div>
                <div className="flex justify-between items-center mb-4">
                    <Typography variant="h6" className="font-bold text-center flex-grow">
                        {data ? 'Edit Member Information' : 'Add Member Information'}
                    </Typography>
                    <ClearIcon onClick={handleClose} className="cursor-pointer" />
                </div>

                <form onSubmit={formik.handleSubmit}>
                    <Grid >
                        <Grid>
                            <Label>Name</Label>
                            <Input
                                id="name"
                                name="name"
                                type="text"
                                placeholder="John Doe"
                                className="w-full"
                                value={formik.values.name}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                            />
                            {formik.touched.name && formik.errors.name && (
                                <div className="text-red-400 text-xs ">{formik.errors.name}</div>
                            )}
                        </Grid>

                        <Grid>
                            <Label>Email</Label>
                            <Input
                                id="email"
                                name="email"
                                type="text"
                                placeholder="John@gmail.com"
                                className="w-full"
                                value={formik.values.email}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                            />
                            {formik.touched.email && formik.errors.email && (
                                <div className="text-red-400 text-xs ">{formik.errors.email}</div>
                            )}
                        </Grid>

                        <Grid>
                            <Label>Phone No</Label>
                            <Input
                                id="phone"
                                name="phone"
                                type="text"
                                placeholder="91-XXXXXXXXXX"
                                className="w-full"
                                value={formik.values.phone}
                                onChange={formik.handleChange}
                                onBlur={formik.handleBlur}
                            />
                            {formik.touched.phone && formik.errors.phone && (
                                <div className="text-red-400 text-xs ">{formik.errors.phone}</div>
                            )}
                        </Grid>

                        <Grid>
                            <DatePicker
                                id="dob"
                                label="Date of Birth"
                                placeholder="Select a date"
                                maxDate="today"
                                defaultDate={formik.values.dob}
                                onChange={(date) => {
                                    formik.setFieldValue('dob', date)
                                }}
                            />
                            {formik.touched.dob && formik.errors.dob && (
                                <div className="text-red-400 text-xs ">{formik.errors.dob}</div>
                            )}
                        </Grid>

                        <Grid>
                            <Label>Gender</Label>
                            <div className="relative">
                                <Select
                                    id="gender"
                                    options={options}
                                    placeholder="Select an option"
                                    value={formik.values.gender}
                                    onChange={(option) => formik.setFieldValue("gender", option)}
                                    className="dark:bg-dark-900"
                                />
                                <span className="absolute text-gray-500 -translate-y-1/2 pointer-events-none right-3 top-1/2 dark:text-gray-400">
                                    <ChevronDownIcon />
                                </span>
                                {formik.touched.gender && formik.errors.gender && (
                                    <div className="text-red-400 text-xs ">{formik.errors.gender}</div>
                                )}
                            </div>
                        </Grid>

                        <Grid>
                            <Label>Upload Goverment Id</Label>

                            <FileInput onChange={handleFileChange} className="custom-class" />
                            {imagePreview && (
                                <Image
                                    src={imagePreview}
                                    alt="Preview"
                                    width={128}
                                    height={128}
                                    className="mt-2 object-cover rounded"
                                />
                            )}
                            {formik.touched.govId && formik.errors.govId && (
                                <div className="text-red-400 text-xs ">{formik.errors.govId}</div>
                            )}
                        </Grid>

                        <Grid>
                            <Label>Select Membership Plan</Label>
                            <div className="relative">
                                <Select
                                    id="plan"
                                    options={plans}
                                    placeholder="Select an option"
                                    value={formik.values.plan}
                                    onChange={(option) => formik.setFieldValue("plan", option)}
                                    className="dark:bg-dark-900"
                                />
                                <span className="absolute text-gray-500 -translate-y-1/2 pointer-events-none right-3 top-1/2 dark:text-gray-400">
                                    <ChevronDownIcon />
                                </span>
                                {formik.touched.plan && formik.errors.plan && (
                                    <div className="text-red-400 text-xs ">{formik.errors.plan}</div>
                                )}
                            </div>
                        </Grid>

                        <Grid>
                            <DatePicker
                                id="startDate"
                                label="Start Date"
                                minDate='today'
                                placeholder="Select a date"
                                defaultDate={formik.values.startDate}
                                onChange={(date) => formik.setFieldValue("startDate", date)}
                            />
                            {formik.touched.startDate && formik.errors.startDate && (
                                <div className="text-red-400 text-xs ">{formik.errors.startDate}</div>
                            )}
                        </Grid>

                        <Grid>
                            <Label>Select Preferred Tee Time</Label>
                            <div className="relative">
                                <Select
                                    id="preferredTeeTime"
                                    options={teeTimeOptions}
                                    placeholder="Select Preferred Time"
                                    value={formik.values.preferredTeeTime}
                                    onChange={(option) => formik.setFieldValue("preferredTeeTime", option)}
                                    className="dark:bg-dark-900"
                                />
                                <span className="absolute text-gray-500 -translate-y-1/2 pointer-events-none right-3 top-1/2 dark:text-gray-400">
                                    <ChevronDownIcon />
                                </span>
                                {formik.touched.preferredTeeTime && formik.errors.preferredTeeTime && (
                                    <div className="text-red-400 text-xs ">{formik.errors.preferredTeeTime}</div>
                                )}
                            </div>
                        </Grid>

                        <Grid>
                            <Label>Profile Type</Label>
                            <div className="relative">
                                <Select
                                    id="profileType"
                                    options={profileTypeOptions}
                                    placeholder="Select Profile Type"
                                    value={formik.values.profileType}
                                    onChange={(option) => formik.setFieldValue("profileType", option)}
                                    className="dark:bg-dark-900"
                                />
                                <span className="absolute text-gray-500 -translate-y-1/2 pointer-events-none right-3 top-1/2 dark:text-gray-400">
                                    <ChevronDownIcon />
                                </span>
                                {formik.touched.profileType && formik.errors.profileType && (
                                    <div className="text-red-400 text-xs ">{formik.errors.profileType}</div>
                                )}
                            </div>
                        </Grid>

                        {!data && (
                            <Grid>
                                <Label>Login Password</Label>
                                <div className="relative">
                                    <Input
                                        id="password"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Set a login password"
                                        className="w-full"
                                        value={formik.values.password}
                                        onChange={formik.handleChange}
                                        onBlur={formik.handleBlur}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 text-xs"
                                    >
                                        {showPassword ? "Hide" : "Show"}
                                    </button>
                                </div>
                                {formik.touched.password && formik.errors.password && (
                                    <div className="text-red-400 text-xs ">{formik.errors.password as string}</div>
                                )}
                                <p className="text-xs text-gray-400 mt-1">This will be used by the member to log in.</p>
                            </Grid>
                        )}

                    </Grid>

                    <div className="flex justify-center mt-6 gap-4">
                        <Button type="submit" variant="contained" color="primary" disabled={loading}>
                            Save
                        </Button>
                        <Button
                            variant="outlined"
                            color="error"
                            onClick={() => {
                                formik.resetForm();
                                handleClose();
                            }}
                        >
                            Cancel
                        </Button>
                    </div>
                </form>
            </div>
        </Modal>
    );
}

export default AddMember;


