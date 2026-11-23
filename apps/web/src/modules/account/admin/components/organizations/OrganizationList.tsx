"use client";

import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { useOptionalSession } from "@shared/auth/hooks/use-session";
import {
	adminOrganizationsQueryKey,
	useAdminOrganizationsQuery,
} from "@account/admin/lib/api";
import { getAdminPath } from "@account/admin/lib/links";
import { deleteAdminOrganization } from "@account/admin/lib/organizations";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import { useConfirmationAlert } from "@shared/components/ConfirmationAlertProvider";
import { Pagination } from "@shared/components/Pagination";
import { Spinner } from "@community/ui/shared/Spinner";
import { useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
	flexRender,
	getCoreRowModel,
	getPaginationRowModel,
	useReactTable,
} from "@tanstack/react-table";
import { Button } from "@community/ui/ui/button";
import { Card } from "@community/ui/ui/card";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { Input } from "@community/ui/ui/input";
import { Table, TableBody, TableCell, TableRow } from "@community/ui/ui/table";
import { EditIcon, MoreVerticalIcon, TrashIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { parseAsInteger, parseAsString, useQueryState } from "nuqs";
import { useEffect, useMemo } from "react";
import { toast } from "sonner";
import { withQuery } from "ufo";
import { useDebounceValue } from "usehooks-ts";

const ITEMS_PER_PAGE = 10;

export function OrganizationList() {
	const t = useTranslations();
	const { confirm } = useConfirmationAlert();
	const { user } = useOptionalSession();
	const queryClient = useQueryClient();

	// AD-06（工单 T-ADMIN-IMPL-03）：删除/改名是 MANAGE_ORGANIZATIONS 写动作
	//（仅 super_admin 持有；operation_admin 只有 VIEW_ORGANIZATIONS）。
	// 无权限时隐藏行内删除入口并在卡头给一句说明，不再渲染必 403 的按钮。
	const canManageOrganizations = hasPermission(
		user,
		AdminPermission.MANAGE_ORGANIZATIONS,
	);
	const [currentPage, setCurrentPage] = useQueryState(
		"currentPage",
		parseAsInteger.withDefault(1),
	);
	const [searchTerm, setSearchTerm] = useQueryState(
		"query",
		parseAsString.withDefault(""),
	);
	const [debouncedSearchTerm, setDebouncedSearchTerm] = useDebounceValue(
		searchTerm,
		300,
		{
			leading: true,
			trailing: false,
		},
	);

	const getPathWithBackToParemeter = (path: string) => {
		const searchParams = new URLSearchParams(window.location.search);
		return withQuery(path, {
			backTo: `${window.location.pathname}${searchParams.size ? `?${searchParams.toString()}` : ""}`,
		});
	};

	const getOrganizationEditPath = (id: string) => {
		return getPathWithBackToParemeter(getAdminPath(`/organizations/${id}`));
	};

	useEffect(() => {
		setDebouncedSearchTerm(searchTerm);
	}, [searchTerm]);

	const { data, isLoading } = useAdminOrganizationsQuery({
		itemsPerPage: ITEMS_PER_PAGE,
		currentPage,
		searchTerm: debouncedSearchTerm,
	});

	useEffect(() => {
		setCurrentPage(1);
	}, [debouncedSearchTerm]);

	const deleteOrganization = async (id: string) => {
		toast.promise(
			async () => {
				// AD-06（工单 T-ADMIN-IMPL-03）：改走平台级删除端点
				// /api/admin/organizations/:id（MANAGE_ORGANIZATIONS）。原 better-auth
				// organization.delete 要求调用者是该组织 owner，平台管理员非成员必失败
				//（D-8）。409「组织下存在关联业务数据（…）」与 403 文案透传，不吞错。
				await deleteAdminOrganization(id);
			},
			{
				loading: t("admin.organizations.deleteOrganization.deleting"),
				success: () => {
					queryClient.invalidateQueries({
						queryKey: adminOrganizationsQueryKey,
					});
					return t("admin.organizations.deleteOrganization.deleted");
				},
				error: (error: unknown) =>
					error instanceof Error
						? error.message
						: t(
								"admin.organizations.deleteOrganization.notDeleted",
							),
			},
		);
	};

	const columns: ColumnDef<
		NonNullable<typeof data>["organizations"][number]
	>[] = useMemo(
		() => [
			{
				accessorKey: "user",
				header: "",
				accessorFn: (row) => row.name,
				cell: ({
					row: {
						original: { id, name, logo, membersCount },
					},
				}) => (
					<div className="flex items-center gap-2">
						<OrganizationLogo name={name} logoUrl={logo} />
						<div className="leading-tight">
							<Link
								href={getOrganizationEditPath(id)}
								className="block font-bold"
							>
								{name}
							</Link>
							<small>
								{t("admin.organizations.membersCount", {
									count: membersCount,
								})}
							</small>
						</div>
					</div>
				),
			},
			{
				accessorKey: "actions",
				header: "",
				cell: ({
					row: {
						original: { id },
					},
				}) => {
					return (
						<div className="flex flex-row justify-end gap-2">
							<DropdownMenu>
								<DropdownMenuTrigger asChild>
									<Button size="icon" variant="ghost">
										<MoreVerticalIcon className="size-4" />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent>
									<DropdownMenuItem asChild>
										<Link
											href={getOrganizationEditPath(id)}
											className="flex items-center"
										>
											<EditIcon className="mr-2 size-4" />
											{t("admin.organizations.edit")}
										</Link>
									</DropdownMenuItem>
									{canManageOrganizations && (
										<DropdownMenuItem
											onClick={() =>
												confirm({
													title: t(
														"admin.organizations.confirmDelete.title",
													),
													message: t(
														"admin.organizations.confirmDelete.message",
													),
													confirmLabel: t(
														"admin.organizations.confirmDelete.confirm",
													),
													destructive: true,
													onConfirm: () =>
														deleteOrganization(id),
												})
											}
										>
											<span className="flex items-center text-destructive hover:text-destructive">
												<TrashIcon className="mr-2 size-4" />
												{t(
													"admin.organizations.delete",
												)}
											</span>
										</DropdownMenuItem>
									)}
								</DropdownMenuContent>
							</DropdownMenu>
						</div>
					);
				},
			},
		],
		[],
	);

	const organizations = useMemo(
		() => data?.organizations ?? [],
		[data?.organizations],
	);

	const table = useReactTable({
		data: organizations,
		columns,
		getCoreRowModel: getCoreRowModel(),
		getPaginationRowModel: getPaginationRowModel(),
		manualPagination: true,
	});

	return (
		<Card className="p-6">
			<div className="mb-4">
				<h2 className="font-semibold text-2xl">
					{t("admin.organizations.title")}
				</h2>
				{!canManageOrganizations && (
					<p className="mt-1 text-[13px] text-hh-muted">
						组织删除需要 manage_organizations
						权限（仅平台超管），当前账号仅可查看列表
					</p>
				)}
			</div>
			<Input
				type="search"
				placeholder={t("admin.organizations.search")}
				value={searchTerm}
				onChange={(e) => setSearchTerm(e.target.value)}
				className="mb-4"
			/>

			<div className="rounded-md border">
				<Table>
					<TableBody>
						{table.getRowModel().rows?.length ? (
							table.getRowModel().rows.map((row) => (
								<TableRow
									key={row.id}
									data-state={
										row.getIsSelected() && "selected"
									}
									className="group"
								>
									{row.getVisibleCells().map((cell) => (
										<TableCell
											key={cell.id}
											className="py-2 group-first:rounded-t-md group-last:rounded-b-md"
										>
											{flexRender(
												cell.column.columnDef.cell,
												cell.getContext(),
											)}
										</TableCell>
									))}
								</TableRow>
							))
						) : (
							<TableRow>
								<TableCell
									colSpan={columns.length}
									className="h-24 text-center"
								>
									{isLoading ? (
										<div className="flex h-full items-center justify-center">
											<Spinner className="mr-2 size-4 text-primary" />
											{t("admin.organizations.loading")}
										</div>
									) : (
										<p>No results.</p>
									)}
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</div>

			{!!data?.total && data.total > ITEMS_PER_PAGE && (
				<Pagination
					className="mt-4"
					totalItems={data.total}
					itemsPerPage={ITEMS_PER_PAGE}
					currentPage={currentPage}
					onChangeCurrentPage={setCurrentPage}
				/>
			)}
		</Card>
	);
}
