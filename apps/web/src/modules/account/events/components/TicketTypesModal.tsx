"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD_DASHED,
	HH_DANGER_TEXT,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Card } from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import {
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { PlusIcon, TrashIcon, UsersIcon } from "@heroicons/react/24/outline";
import { useState } from "react";
import { useFieldArray } from "react-hook-form";

import type { TicketType } from "./types";

interface TicketTypesModalProps {
	control: any;
	ticketTypes: TicketType[];
	children: React.ReactNode;
}

export function TicketTypesModal({
	control,
	ticketTypes,
	children,
}: TicketTypesModalProps) {
	const [open, setOpen] = useState(false);

	const ticketTypeFields = useFieldArray({
		control,
		name: "ticketTypes",
	});

	const getTicketTypeSummary = () => {
		if (ticketTypes.length === 0) {
			return "免费参与";
		}
		return `${ticketTypes.length} 种票价`;
	};

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger asChild>{children}</DialogTrigger>
			<DialogContent className="sm:max-w-2xl max-h-[85vh] lg:max-h-[88vh] overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
						<UsersIcon className="w-5 h-5" />
						票种设置
					</DialogTitle>
					<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
						为不同角色设置不同的票种和价格（可选，默认免费参与）
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-6 py-4">
					<div className="space-y-4">
						<div className="flex items-center justify-between">
							<div>
								<Label>门票类型</Label>
								<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
									设置不同角色的门票，每个票种都有独立的人数限制
								</p>
							</div>
						</div>

						{ticketTypeFields.fields.length === 0 && (
							<div className={HH_CARD_DASHED}>
								<UsersIcon className="mx-auto mb-3 h-12 w-12 text-hh-muted opacity-50" />
								<p className="mb-2 text-[13px] leading-[1.6] text-hh-muted">
									活动默认免费参与
								</p>
								<p className="text-[13px] leading-[1.6] text-hh-muted">
									如需为不同角色设置不同价格，请点击"添加票种"
								</p>
							</div>
						)}

						{ticketTypeFields.fields.map((field, index) => (
							<Card
								key={field.id}
								className="rounded-[14px] border border-hh-line bg-hh-surface p-4 shadow-hh"
							>
								<div className="flex justify-between items-start mb-4">
									<Label>票种 {index + 1}</Label>
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() =>
											ticketTypeFields.remove(index)
										}
										className={cn(
											HH_BTN_GHOST,
											HH_DANGER_TEXT,
											HH_BTN_SM,
										)}
									>
										<TrashIcon className="w-4 h-4" />
									</Button>
								</div>
								<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
									<FormField
										control={control}
										name={`ticketTypes.${index}.name`}
										render={({ field }) => (
											<FormItem>
												<FormLabel>
													票种名称 *
												</FormLabel>
												<FormControl>
													<Input
														placeholder="如：早鸟票、学生票、VIP票"
														{...field}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
									<FormField
										control={control}
										name={`ticketTypes.${index}.price`}
										render={({ field }) => (
											<FormItem>
												<FormLabel>价格 (元)</FormLabel>
												<FormControl>
													<Input
														type="number"
														min="0"
														step="0.01"
														placeholder="0"
														{...field}
														onChange={(e) =>
															field.onChange(
																Number.parseFloat(
																	e.target
																		.value,
																) || 0,
															)
														}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>
								<div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
									<FormField
										control={control}
										name={`ticketTypes.${index}.quantity`}
										render={({ field }) => (
											<FormItem>
												<FormLabel>票数量 *</FormLabel>
												<FormControl>
													<Input
														type="number"
														min="1"
														placeholder="10"
														{...field}
														onChange={(e) =>
															field.onChange(
																Number.parseInt(
																	e.target
																		.value,
																) || 1,
															)
														}
													/>
												</FormControl>
												<FormDescription>
													此票种的人数限制
												</FormDescription>
												<FormMessage />
											</FormItem>
										)}
									/>
									<FormField
										control={control}
										name={`ticketTypes.${index}.description`}
										render={({ field }) => (
											<FormItem>
												<FormLabel>
													描述 (可选)
												</FormLabel>
												<FormControl>
													<Input
														placeholder="票种说明，如适用人群等"
														{...field}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>
							</Card>
						))}

						{/* 添加票种按钮 */}
						<Button
							type="button"
							variant="outline"
							className={cn(HH_BTN_GHOST, "w-full")}
							onClick={() =>
								ticketTypeFields.append({
									name: "",
									description: "",
									price: 0,
									quantity: 10,
								})
							}
						>
							<PlusIcon className="w-4 h-4 mr-2" />
							添加票种
						</Button>
					</div>

					{/* <div className="flex justify-end gap-2 pt-4 border-t">
						<Button
							variant="outline"
							onClick={() => setOpen(false)}
						>
							关闭
						</Button>
					</div> */}
				</div>
			</DialogContent>
		</Dialog>
	);
}

export function TicketTypesSummary({
	ticketTypes,
}: { ticketTypes: TicketType[] }) {
	if (ticketTypes.length === 0) {
		return (
			<div className="text-[13px] leading-[1.6] text-hh-muted">
				免费参与
			</div>
		);
	}

	return (
		<div className="space-y-2">
			{ticketTypes.map((ticket, index) => (
				<div
					key={index}
					className="flex items-center justify-between text-sm leading-[1.6]"
				>
					<span className="text-[15px] font-semibold text-hh-ink">
						{ticket.name}
					</span>
					<div className="flex items-center gap-2">
						<Badge className={cn(HH_TAG_MUTED)}>
							¥{ticket.price}
						</Badge>
						<span className="text-[13px] leading-[1.6] text-hh-muted tabular-nums">
							{ticket.quantity}张
						</span>
					</div>
				</div>
			))}
		</div>
	);
}
