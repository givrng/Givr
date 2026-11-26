import axios, { AxiosError, type AxiosRequestConfig, type AxiosResponse } from "axios";
import { useCallback } from "react";
import type { UserTypes } from "../../interface/interfaces";

interface PendingRequest {
    resolve:(response:any)=>void;
    reject:(error:unknown)=>void;
}

/** Fired when the refresh token is rejected, i.e. the user must sign in again */
export const SESSION_EXPIRED_EVENT = "givr:session-expired";

export default function useAuthFetch(path:UserTypes){

    let isRefreshing= false;
    let refreshPromise:Promise<number>|null=null;
    
    const ApiBaseUrl = import.meta.env.VITE_API_BASE_URL;

    const authFetch = async (url:string, options?:RequestInit):Promise<Response> =>{
        let response = await fetch(url, {...options, credentials: "include"});

        if(response.status == 403){
            if(!isRefreshing){
                isRefreshing = true;
                refreshPromise = refresh()
            }

            const refreshStatus = await refreshPromise;

            isRefreshing=false;
            refreshPromise=null;

            if(refreshStatus==200){
                response = await fetch(url, {...options, credentials: "include"});
            }
        }
        return response;
    }

    const refresh = async ():Promise<number>=>{
        return 10;
    }
    
    const API = useCallback(()=>{
        let isRefreshing = false
        let requestQueue:PendingRequest[] = []

        const instance = axios.create({
            baseURL: `${ApiBaseUrl}/${path}`,
            timeout: 5000,
            headers: {
                'Content-Type': 'application/json',
            },
            withCredentials: true
        })


        const processQueue = (error:unknown)=>{
            requestQueue.forEach((p)=>{
                if(error)
                    p.reject(error)
                else
                    p.resolve(error)
            })
            requestQueue = []
        }


        instance.interceptors.response.use((response)=>response, async (error:AxiosError)=>{

            const originalRequest = error.config as AxiosRequestConfig & {_retry?:boolean}

            // No access token gives 403; an expired or invalid one gives 401. Both mean "refresh and retry once".
            const status = error.response?.status
            if(status !== 401 && status !== 403){
                return Promise.reject(error)
            }

            // Login, signup and refresh failures are real answers (e.g. wrong password), never a reason to refresh
            if(error.config?.url?.includes("/auth/")){
                return Promise.reject(error)
            }

            if(originalRequest._retry)
                return Promise.reject(error)

            if(isRefreshing){
                return new Promise<AxiosResponse>((resolve, reject)=>{
                    requestQueue.push({resolve, reject})
                })
                .then(()=>instance(originalRequest))
                .catch((err)=>Promise.reject(err))
            }
            originalRequest._retry = true;
            isRefreshing = true;

            try{
                await instance.get("/auth/refresh", {
                    baseURL: ApiBaseUrl,
                    withCredentials:true
                })

                processQueue(null)
                
                return instance(originalRequest)
            }catch(refreshErr){
                processQueue(refreshErr)
                // The session is over: let the auth provider send guarded pages to sign-in (with a way back)
                window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
                // Surface the original failure (its status and message), not the refresh endpoint's
                return Promise.reject(error)
            }finally{
                isRefreshing = false;
            }
        })

        return instance
    }, [ApiBaseUrl, path])

   const Logout = useCallback(async ()=>{
        await API().post("/logout", null)
   }, [API])
    return {API, Logout, authFetch };
}