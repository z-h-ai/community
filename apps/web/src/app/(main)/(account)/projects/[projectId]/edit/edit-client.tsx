"use client";

import { useToast } from "@/hooks/use-toast";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { Button } from "@community/ui/ui/button";
import { Skeleton } from "@community/ui/ui/skeleton";
import { ArrowLeftIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProjectEditForm } from "./ProjectEditForm";

export default function ProjectEditClient() {
	const router = useRouter();
	const params = useParams();
	const { toast } = useToast();
	const [isLoading, setIsLoading] = useState(false);
	const [project, setProject] = useState(null);
	const [isLoadingProject, setIsLoadingProject] = useState(true);

	const projectId = params.projectId as string;

	// Load project data
	useEffect(() => {
		const fetchProject = async () => {
			try {
				const response = await fetch(`/api/projects/${projectId}`);
				if (!response.ok) {
					throw new Error("Failed to fetch project");
				}
				const data = await response.json();
				setProject(data.project);
			} catch (error) {
				console.error("Error fetching project:", error);
				toast({
					title: "Error",
					description: "Failed to load project. Please try again.",
					variant: "destructive",
				});
				router.push("/projects");
			} finally {
				setIsLoadingProject(false);
			}
		};

		fetchProject();
	}, [projectId]);

	const handleSubmit = async (data: any) => {
		setIsLoading(true);
		try {
			const response = await fetch(`/api/projects/${projectId}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(data),
			});

			if (!response.ok) {
				// W7（P2）：透传服务端 error 字段（如内容审核未通过），不再统一吞成
				// "Failed to update project"——解析写法对照 create 页 ProjectCreatePage
				let errorMessage = "Failed to update project";
				try {
					const error = await response.json();
					if (error?.error) {
						errorMessage = error.error;
					}
				} catch (parseError) {
					console.error(
						"Failed to parse project update error response:",
						parseError,
					);
				}
				console.error(
					"Server error response:",
					response.status,
					response.statusText,
				);
				throw new Error(errorMessage);
			}

			toast({
				title: "Success",
				description: "作品更新成功！",
			});

			router.push("/projects");
		} catch (error) {
			console.error("Error updating project:", error);
			toast({
				title: "Error",
				description:
					error instanceof Error && error.message
						? error.message
						: "Failed to update project. Please try again.",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};

	if (isLoadingProject) {
		return (
			<>
				<MobilePageHeader title="编辑作品" />
				<div className="min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]">
					<div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
						<div className="space-y-4">
							<Skeleton className="h-8 w-48 bg-hh-fill" />
							<Skeleton className="h-4 w-64 bg-hh-fill" />
							<Skeleton className="h-64 w-full bg-hh-fill" />
						</div>
					</div>
				</div>
			</>
		);
	}

	if (!project) {
		return (
			<>
				<MobilePageHeader title="编辑作品" />
				<div className="min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]">
					<div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
						<div className="rounded-[24px] border border-hh-line border-dashed px-6 py-16 text-center text-[13px] text-hh-muted">
							项目不存在
						</div>
					</div>
				</div>
			</>
		);
	}

	return (
		<>
			<MobilePageHeader title="编辑作品" />
			<div className="min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]">
				<div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
					{/* Header */}
					<div className="mb-6 flex items-center gap-4 sm:mb-8">
						<Button
							variant="outline"
							size="sm"
							onClick={() => router.back()}
							className="hidden rounded-full border-hh-line bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill sm:flex sm:items-center sm:gap-2"
						>
							<ArrowLeftIcon className="h-4 w-4" />
							返回
						</Button>
						<div>
							<h1 className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
								编辑作品
							</h1>
							<p className="mt-1.5 text-sm leading-[1.6] text-hh-muted">
								更新你的作品信息
							</p>
						</div>
					</div>

					{/* Edit Form */}
					<ProjectEditForm
						project={project}
						onSubmit={handleSubmit}
						isLoading={isLoading}
					/>
				</div>
			</div>
		</>
	);
}
