import { ClockIcon, GroupIcon, StarIcon, VerifiedIcon } from "../../components/icons"
import React, { useEffect, useMemo, useState } from "react";
import UserDashboardInformation from "../../components/Volunteer/userDashBoardInfo";
import Dashboard from "../../components/Volunteer/dashboard";

import type { MetricProps, OrganizationDashboardProps, OrganizationNavTypes, OrganizationQuickActions } from "../../interface/interfaces";
import { ProjectHub } from "../../components/Volunteer/projectHub";
import { DashboardHeader } from "../../components/dashboardHeader";

import { ApplicationHub } from "../../components/Organization/applicationHub";
import useAuthFetch from "../../components/hooks/useAuthFetch";
import OrganizationProfilePage from "./OrganizationProfilePage";
import { useSocketConnection } from "../../components/Chat/socketConnection";
import { useAttentionCounts } from "../../components/hooks/useAttentionCounts";
import { loadOrganizationAttention } from "./organizationAttention";

export const DashboardPage = () => {

    const loadSocketConnection = useSocketConnection()

    const [active, setActive] = useState<OrganizationNavTypes>("Dashboard");
    const [dashboardIsMounted, setDashboardIsMounted] = useState(false);
    // Counter used to trigger ProjectHub re-fetch when a project is completed
    const [projectHubRefreshKey, setProjectHubRefreshKey] = useState(0);
    const [dashboard, setDashboard] = useState<OrganizationDashboardProps>({
        name: "", 
        projects: {
            
            draftProjects: [],
            openProjects: [],
            ongoingProjects: [],
            completedProjects: [],
            closedProjects: []
        },
    
        rating: 0.0,
        applicationStats: {
            numApplied: 0,
            numApproved: 0,
            numRejected:0
        },
        status: "PENDING"

    });
    
    const metrics = useMemo<MetricProps[]>(()=>[
        {
            title: "Active Projects",
            context: `${dashboard.projects.openProjects.length} projects open for applicants`,
            icon: <ClockIcon color="#34A853" />,
            value: `${dashboard.projects.ongoingProjects.length}`,
            color: "#34A853"
        },
        {
            title: "Total Volunteers",
            context: `${dashboard.applicationStats.numApplied} applicants`,
            icon: <GroupIcon color="#1A73E8" />,
            value: `${dashboard.applicationStats.numApproved}`,
            color: "#1A73E8"
        },
        {
            title: "Average Rating",
            context: ` `,
            icon: <StarIcon color="#FBBC05" fill="none" />,
            value: `${dashboard.rating}`,
            color: "#FBBC05"
        },
        {
            title: "Completed Projects",
            context: `${dashboard.projects.draftProjects.length} draft projects`,
            icon: <VerifiedIcon color="#B86705" />,
            value: `${dashboard.projects.completedProjects.length}`,
            color: "#B86705"
        }
    ], [dashboard])

    const {API} = useAuthFetch("organization")
    // const verifyAuth = useVerifyAuth()
    const buttons = new Map<string, string>()
    buttons.set("Dashboard", "Dashboard")
    buttons.set("Project Management", "Project Management")
    buttons.set("Applications", "Applications")
    buttons.set("Profile", "Profile")


    const activateNavButton = (event: React.MouseEvent<HTMLButtonElement>) => {
        // The tab name is in value: textContent would include the count bubble ("Applications2")
        const selectButtonValue = buttons.get(event.currentTarget.value || event.currentTarget.textContent);
        setActive(selectButtonValue ? selectButtonValue as OrganizationNavTypes : "Dashboard")
    }
    
    const fetchOrganizationDashboard = ()=>{
        API().get("/dashboard")
        .then((response)=>{
            setDashboard(response.data as OrganizationDashboardProps)
        })
        
    }
    const quickAction = (action: OrganizationQuickActions) => {
        switch (action) {
            case "Create New Project":
                setActive("Project Management" as OrganizationNavTypes)
                break;
            case "Review pending applications":
                setActive("Applications")
                break;
            case "Edit Profile":
                setActive("Profile")
                break;
        }
    }

    useEffect(() => {
        (async () => {
            await fetchOrganizationDashboard()  
        })()

        // loadSocketConnection?.setHasMounted(true)
    }, [dashboardIsMounted])

    // Tab counts: applicants waiting for a decision, and drafts ready to publish
    const { data: attention } = useAttentionCounts(() => loadOrganizationAttention(API()))
    // Drafts only need attention once the organization is verified, since publishing needs verification
    const isVerified = dashboard?.status === "VERIFIED"
    const tabCounts = attention ? {
        Applications: attention.pendingApplications,
        "Project Management": dashboard?.status ? (isVerified ? attention.draftProjects : 0) : null,
    } : undefined

    const notificationCount = loadSocketConnection?.totalCount || 0
    return <>
        <main>
            <DashboardHeader isOrganization={true}/>
            {<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-15 ">
                <UserDashboardInformation notificationCount={notificationCount} activeButton={active} buttons={[...buttons.keys()]} onClick={activateNavButton} username={dashboard.name} isOrganization={true} badges={tabCounts}/>
                {active == "Dashboard" && dashboard && <Dashboard projects={[]} metrics={metrics} orgTriggerAction={quickAction} hasMounted={()=>setDashboardIsMounted(!dashboardIsMounted)} />}
                {active == "Project Management" && <ProjectHub key={projectHubRefreshKey} isOrganization={true} orgTriggerAction={quickAction}/>}
                {active == "Applications" && <ApplicationHub onProjectCompleted={() => {
                    setProjectHubRefreshKey(k => k + 1);
                    setDashboardIsMounted(m => !m);
                }}/>}
                {active == "Profile" && <OrganizationProfilePage/>}
            </div>}
        </main>
    </>
}