import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import axios from "axios";
import useAuthFetch, { SESSION_EXPIRED_EVENT } from "../hooks/useAuthFetch";
import type { UserTypes } from "../../interface/interfaces";

export type AuthenticatedContextType= {
    isAuthenticated: boolean;
    verify:(user:UserTypes)=>Promise<void>;
    authChecked:boolean;
    /** The session check failed for a reason other than "not signed in" (server error, network). Not a sign-out */
    authError:boolean;
    logout:()=>void;
    signin: ()=>void;
    currentUser: AuthDetails|null;
    setCurrentUser:(user:AuthDetails)=>void
}

export interface AuthDetails {
    userId: string;
    email: string;
}
const AuthContext = createContext<AuthenticatedContextType | undefined>(undefined)

export const AuthenticatedFlagProvider: React.FC<{children:React.ReactNode}> = ({children})=>{

    const authUser = useRef<AuthDetails|null>(null)
    let currentUser = authUser.current
    const [isAuthenticated, setIsAuthenicated] = useState<boolean>(false);
    const [authChecked, setAuthChecked] = useState<boolean>(false);
    const [authError, setAuthError] = useState<boolean>(false);

    const {API} = useAuthFetch("")

    // A failed token refresh anywhere in the app ends the session; RequireAuth then redirects to sign-in
    useEffect(()=>{
        const onExpired = ()=>{
            authUser.current = null
            setAuthError(false)
            setIsAuthenicated(false)
        }
        window.addEventListener(SESSION_EXPIRED_EVENT, onExpired)
        return ()=>window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired)
    }, [])

    const verify = async (user:UserTypes)=>{
        try{
            let response = await API().get(`${user}/me/details`)
            let authDetails = response.data as AuthDetails;
            setCurrentUser(authDetails)
            setAuthError(false)
            setIsAuthenicated(true)
        }catch(error){
            setIsAuthenicated(false)
            // Only 401/403 (after the refresh retry) mean "not signed in". A 5xx or a network failure used to be
            // treated the same, which sent signed-in people back to sign-in in a loop they couldn't get out of.
            const status = axios.isAxiosError(error) ? error.response?.status : undefined
            setAuthError(status !== 401 && status !== 403)
        }finally{
            setAuthChecked(true)
        }
    }

    const logout = ()=>{
        setIsAuthenicated(false)
    }

    const signin = ()=>{
        setIsAuthenicated(true)
    }
    
    const setCurrentUser = (user:AuthDetails)=>{
        authUser.current = user;
    }
    

    return <AuthContext.Provider value={{isAuthenticated, logout, signin, verify, authChecked, authError, currentUser, setCurrentUser}}>
        {children}
    </AuthContext.Provider>
}

export const useVerifyAuth = ()=>useContext(AuthContext)