import { apiClient } from "@community/lib-client/api/api-client";
import type {
	UploadAllocation,
	UploadAllocationRequest,
} from "@community/lib-shared/uploads/purposes";
import { useMutation } from "@tanstack/react-query";

export const signedUploadUrlMutationKey = ["signed-upload-url"];
export const useSignedUploadUrlMutation = () => {
	return useMutation({
		mutationKey: signedUploadUrlMutationKey,
		// 客户端只声明用途，key 由服务端分配（自报 path 可指向他人已有对象）
		mutationFn: async (
			query: UploadAllocationRequest,
		): Promise<UploadAllocation> => {
			const response = await apiClient.uploads["signed-upload-url"].$post(
				{
					query,
				},
			);

			if (!response.ok) {
				throw new Error("Failed to get signed upload url");
			}

			return response.json();
		},
	});
};
