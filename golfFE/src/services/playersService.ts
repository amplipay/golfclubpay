import { api_urls } from "@/utils/apiRoutes";
import { getData, deleteData, putFormData, postFormData, putData } from "@/utils/apiHandler";
import { handleApiResponse } from "@/utils/common";

export const addPlayer = async (payload: any) => {
    const url = api_urls.baseUrl + api_urls.player.add;
    const response = await postFormData(url, payload);
    return await handleApiResponse(response);
};

export const getPlayer = async () => {
    const url = api_urls.baseUrl + api_urls.player.getAll;
    const response = await getData(url);
    return await handleApiResponse(response);
};

export const updatePlayer = async (id: any, payload: any) => {
    const url = `${api_urls.baseUrl}${api_urls.player.update}/${id}`;
    const response = await putFormData(url, payload);
    return await handleApiResponse(response, 'UPDATE');
};

export const updatePlayerStatus = async (id: string, status: string) => {
    const url = `${api_urls.baseUrl}${api_urls.player.updateStatus}/${id}`;
    const response = await putData(url, { status });
    return await handleApiResponse(response, 'UPDATE');
};

export const deletePlayer = async (id: string) => {
    const url = `${api_urls.baseUrl}${api_urls.player.delete}/${id}`;
    const response = await deleteData(url);
    return await handleApiResponse(response, 'DELETE');
};

export const getPlayerByNumber = async (phone : any) => {
    const url = `${api_urls.baseUrl + api_urls.player.getByNumber}?phone=${encodeURIComponent(phone)}`;
    const response = await getData(url);
    return await handleApiResponse(response);
}