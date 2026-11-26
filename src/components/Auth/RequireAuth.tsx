import { Navigate, useLocation } from "react-router-dom"
import { useVerifyAuth } from "./AuthContext"
import { useEffect, useState } from "react"
import { PageLoader } from "../icons"
import { signInPathFor } from "../../utils/safeRedirect"
import useAuthFetch from "../hooks/useAuthFetch"

type Role = "volunteer"|"organization"
const OTHER_ROLE: Record<Role, Role> = { volunteer: "organization", organization: "volunteer" }

// Pages that exist for both roles, so a user signed in as the other role can be sent to their own copy
const SHARED_PATHS = ["/verification/complete"]

export const RequireAuth:React.FC<{children:React.ReactNode, user:Role}> = ({children, user})=>{
    const verifyAuth = useVerifyAuth()
    const location = useLocation()
    const {API} = useAuthFetch("")
    // Whether the visitor is signed in as the other role: null until checked
    const [signedInAsOther, setSignedInAsOther] = useState<boolean|null>(null)

    // The auth flags are shared app-wide, so they may still describe a check for another role
    // (e.g. right after being redirected from an organization page). Only trust a check made for this role.
    const [checkedFor, setCheckedFor] = useState<Role|null>(null)
    useEffect(()=>{
        let cancelled = false
        setCheckedFor(null)
        void (verifyAuth?.verify(user) ?? Promise.resolve()).finally(()=>{ if(!cancelled) setCheckedFor(user) })
        return ()=>{ cancelled = true }
    }, [user])

    const authChecked = checkedFor === user && Boolean(verifyAuth?.authChecked)
    const notAuthenticated = authChecked && !verifyAuth?.isAuthenticated

    // A link (e.g. a payment provider's return URL) can land someone on the wrong role's pages.
    // Before asking them to sign in again, check whether they already have a session for the other role.
    useEffect(()=>{
        if(!notAuthenticated) { setSignedInAsOther(null); return }
        let cancelled = false
        API().get(`${OTHER_ROLE[user]}/me/details`)
            .then(()=>{ if(!cancelled) setSignedInAsOther(true) })
            .catch(()=>{ if(!cancelled) setSignedInAsOther(false) })
        return ()=>{ cancelled = true }
    }, [notAuthenticated, user, API])

    if(!authChecked || (notAuthenticated && signedInAsOther === null))
        return <PageLoader color={`${user=='volunteer'?'blue':'green'}`}/>

    if(verifyAuth?.isAuthenticated)
        return children

    if(signedInAsOther){
        const other = OTHER_ROLE[user]
        const subPath = location.pathname.replace(/^\/[^/]+/, "")
        const target = SHARED_PATHS.includes(subPath) ? `/${other}${subPath}` : `/${other}`
        return <Navigate to={target} replace/>
    }

    // Shared project links keep their existing ?redirect=project=<id> flow (also used by Google sign-in)
    const projectId = new URLSearchParams(location.search).get("project")
    if(projectId)
        return <Navigate to={`/signin?redirect=project=${encodeURIComponent(projectId)}`} replace/>

    // We already know the role this page needs, so skip the role picker and come back here after signing in
    return <Navigate to={signInPathFor(user, `${location.pathname}${location.search}`)} replace/>
}
