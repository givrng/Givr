import { BriefcaseIcon, ClockIcon, ShieldIcon, StarIcon } from "../../components/icons"
import React, { useEffect, useRef, useState } from "react";
import UserDashboardInformation from "../../components/Volunteer/userDashBoardInfo";
import Dashboard from "../../components/Volunteer/dashboard";

import type { MetricProps, NavTypes, VolunteerQuickActions, VolunteerDashboardProps, ProjectProps } from "../../interface/interfaces";
import { DashboardHeader } from "../../components/dashboardHeader";
import useAuthFetch from "../../components/hooks/useAuthFetch";
import MyVolunteering from "../../components/Volunteer/MyVolunteering";
import ProfilePage from "../../components/Profile";
import { ProjectHub } from "../../components/Volunteer/projectHub";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ProjectCard } from "../../components/ReuseableComponents";
import { useGenericModal } from "../../components/hooks/useGenericModal";
import { useAlert } from "../../components/hooks/useAlert";
import { useSocketConnection } from "../../components/Chat/socketConnection";

export const DashboardPage = () => {
    const [searchParams, setSearchParams] = useSearchParams()
    // ?verify=identity (from the Initiatives page, or a "Verify my identity" link anywhere in the app) opens the
    // profile on the identity verification form. Counted, so every click opens it, not only the first page load
    const [verifyRequest, setVerifyRequest] = useState(() => searchParams.get("verify") === "identity" ? 1 : 0)
    const [active, setActive] = useState<NavTypes>(() => {
        if (verifyRequest > 0) return "Profile & Achievements";
        // ?tab=opportunities (from the public "Opportunities" link) opens the Find Opportunities tab directly
        if (searchParams.get("tab") === "opportunities") return "Find Opportunities";
        return "Dashboard";
    });
    const [dashboardIsMounted, setDashboardIsMounted] = useState(false)
    const navigate = useNavigate()
    const [volunteerDashboard, setVolunteerDashboard] = useState<VolunteerDashboardProps>({
        firstname: "",
        profileCompleted: false,
        projectApplications: []
    });

    const [metrics, setMetrics] = useState<MetricProps[]>([
        {
            title: "Projects Applied",
            context: "",
            icon: <ClockIcon />,
            value: "",
            color: "#1A73E8"
        },
        {
            title: "Approved Projects",
            context: "",
            icon: <BriefcaseIcon />,
            value: "",
            color: "#34A853"
        },
        {
            title: "Badges Earned",
            context: "",
            icon: <ShieldIcon fill="none" color="#FBBC05" />,
            value: "",
            color: "#FBBC05"
        },
        {
            title: "Rating",
            context: "",
            icon: <StarIcon color="#237238" fill="none" />,
            value: "",
            color: "#34A853"
        }
    ])


    const buttons = new Map<string, string>()
    buttons.set("Dashboard", "Dashboard")
    buttons.set("Find Opportunities", "Find Opportunities")
    buttons.set("My Volunteering", "My Volunteering")
    buttons.set("Profile & Achievements", "Profile & Achievements")


    // Makes requests with automatic refresh logic when access token expires
    const {API} = useAuthFetch("volunteer")


    // const projects = rawProjects as ProjectProps[]
    const activateNavButton = (event: React.MouseEvent<HTMLButtonElement>) => {
        const selectButtonValue = buttons.get(event.currentTarget.value || event.currentTarget.textContent);
        setActive(selectButtonValue ? selectButtonValue as NavTypes : "Dashboard")
    }


    const quickAction = (action: VolunteerQuickActions) => {
        switch (action) {
            case "Initiatives":
                navigate("/individual")
                break;
            case "Update Profile":
                setActive("Profile & Achievements")
                break;
        }
    }

    const loadUserProfile =  (): VolunteerDashboardProps | null => {
        API().get(`/dashboard`, {
            withCredentials:true
        })
        .then(response=>{
            setVolunteerDashboard(response.data as VolunteerDashboardProps)
        })

        return null
    }


    useEffect(() => {
        (() => {
            loadUserProfile()
        })()
    }, [dashboardIsMounted])

    useEffect(() => {

        if (!volunteerDashboard.projectApplications) return;

        const applications = volunteerDashboard.projectApplications;
        const approvedApplicatins = applications.filter((app) => app.status === "APPROVED");

        const totalApplied = applications.length;
        const approvedThisMonth = approvedApplicatins.filter((app) => {
            const appliedDate = new Date(app.appliedAt)
            const now = new Date();

            return (
                appliedDate.getMonth() == now.getMonth() &&
                appliedDate.getFullYear() === now.getFullYear()
            )
        }).length

        setMetrics((prev) => prev.map((metric) => {
            if (metric.title === "Projects Applied") {
                return {
                    ...metric,
                    value: totalApplied.toString(),
                    context: `+ ${approvedThisMonth} approved this month`,
                }
            }

            if (metric.title == "Approved Projects") {
                return {
                    ...metric,
                    value: approvedApplicatins.length.toString(),
                    context: `+${approvedThisMonth} this month`
                }
            }

            // Badges and Rating may not be returned by the dashboard API yet.
            // Set them to a neutral placeholder so the UI shows "—" instead of
            // an infinite loading skeleton pulse.
            if (metric.title === "Badges Earned" && metric.value === "") {
                return {
                    ...metric,
                    value: "0",
                    context: "No badges earned yet",
                }
            }

            if (metric.title === "Rating" && metric.value === "") {
                return {
                    ...metric,
                    value: "—",
                    context: "No ratings yet",
                }
            }

            return metric
        }))
    }, [volunteerDashboard])

    const {openModal, ModalComponent, closeModal} = useGenericModal()

    // Links to ?verify=identity can come from inside this page (e.g. a project pop-up), where the page is already
    // mounted, so react to the URL changing rather than reading it once. Then drop the one-off flag so a refresh
    // or back navigation doesn't reopen the form
    const wantsVerification = searchParams.get("verify") === "identity"
    const isFirstVerifyCheck = useRef(true)
    useEffect(()=>{
        const firstCheck = isFirstVerifyCheck.current
        isFirstVerifyCheck.current = false
        if(!searchParams.has("verify")) return
        if(wantsVerification && !firstCheck){
            // The first load already opened it through the initial state
            closeModal()
            setActive("Profile & Achievements")
            setVerifyRequest(count => count + 1)
        }
        if(wantsVerification) window.scrollTo({ top: 0 })
        setSearchParams(prev => {
            const next = new URLSearchParams(prev)
            next.delete("verify")
            return next
        }, { replace: true })
    }, [searchParams, wantsVerification, closeModal, setSearchParams])
    const {alertMessage, AlertDialog} = useAlert({isOrg: false})
    useEffect(()=>{
       ( async ()=>{
            let projectId = searchParams.get("project")
            if(!projectId)
                return
            try{
                const response = await API().get(`/projects/${projectId}`)
                let project = response.data as ProjectProps
                openModal(<ProjectCard {...project}/>, ()=>{
                    // Read the current URL, not the one from page load, so other params (e.g. ?verify) aren't brought back
                    setSearchParams(prev => {
                        const next = new URLSearchParams(prev)
                        next.delete("project")
                        return next
                    }, { replace: true })
                })
            }catch{
                alertMessage("Failed to fetch project")
            }
        })()

    }, [])

    const notificationCount = useSocketConnection()?.totalCount || 0
    return <>
        <main className="">
            <DashboardHeader />
            <div className="max-w-7xl h-svh mx-auto px-4 sm:px-6 lg:px-8 mt-15">
                <UserDashboardInformation notificationCount={notificationCount} activeButton={active} buttons={[...buttons.keys()]} onClick={activateNavButton} username={volunteerDashboard?.firstname} />
                {active == "Dashboard" && <Dashboard metrics={metrics} triggerAction={quickAction} hasMounted={()=>setDashboardIsMounted(!dashboardIsMounted)} profileCompleted={volunteerDashboard.profileCompleted}/>}
                {active == "Find Opportunities" && <ProjectHub />}
                {active == "My Volunteering" && <MyVolunteering/>}
                {active == "Profile & Achievements" && <ProfilePage verifying={verifyRequest > 0} verifyRequest={verifyRequest}/>}
            </div>
            <ModalComponent/>
            <AlertDialog/>
        </main>
    </>
}