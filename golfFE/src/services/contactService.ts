import { api_urls } from "@/utils/apiRoutes";
import { getData } from "@/utils/apiHandler";
import { handleApiResponse } from "@/utils/common";

export const getAllContactEnquiries = async () => {
  const url = api_urls.baseUrl + api_urls.contact.getAll;
  const response = await getData(url);
  return await handleApiResponse(response);
};
