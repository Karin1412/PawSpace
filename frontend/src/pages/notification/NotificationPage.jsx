import { apiFetch } from "../../utils/apiFetch.js";

import {useEffect,useState} from "react";
import {io} from "socket.io-client";
import {relativeTime} from "../../utils/relativeTime";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";

import LoadingSpinner from "../../components/common/LoadingSpinner";

import { IoSettingsOutline } from "react-icons/io5";
import { FaUser } from "react-icons/fa";
import { FaHeart } from "react-icons/fa6";

const NotificationPage = () => {
	const queryClient = useQueryClient();const {data:me}=useQuery({queryKey:["authUser"]});
 const [now,setNow]=useState(Date.now());useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);const s=io();s.on("notification:new",()=>queryClient.invalidateQueries({queryKey:["notifications"]}));return()=>{clearInterval(t);s.disconnect()}},[queryClient]);
	const { data: notifications, isLoading } = useQuery({
		queryKey: ["notifications"],
		queryFn: async () => {
			try {
				const res = await apiFetch("/api/notifications");
				const data = await res.json();
				if (!res.ok) throw new Error(data.error || "Something went wrong");
				return data;
			} catch (error) {
				throw new Error(error);
			}
		},
	});

	const { mutate: deleteNotifications } = useMutation({
		mutationFn: async () => {
			try {
				const res = await apiFetch("/api/notifications", {
					method: "DELETE",
				});
				const data = await res.json();

				if (!res.ok) throw new Error(data.error || "Something went wrong");
				return data;
			} catch (error) {
				throw new Error(error);
			}
		},
		onSuccess: () => {
			toast.success("Đã xóa thông báo");
			queryClient.invalidateQueries({ queryKey: ["notifications"] });
		},
		onError: (error) => {
			toast.error(error.message);
		},
	});

	return (
		<>
			<div className='flex-[4_4_0] border-l border-r border-gray-700 min-h-screen'>
				<div className='flex justify-between items-center p-4 border-b border-gray-700'>
					<p className='font-bold'>Thông báo</p>
					<details className="notice-menu" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}><summary aria-label="Cài đặt thông báo">⚙</summary><button onClick={e=>{e.currentTarget.closest('details').open=false;if(confirm('Xóa tất cả thông báo?'))deleteNotifications()}}>Xóa tất cả thông báo</button></details>
				</div>
				{isLoading && (
					<div className='flex justify-center h-full items-center'>
						<LoadingSpinner size='lg' />
					</div>
				)}
				{notifications?.length === 0 && <div className='text-center p-4 font-bold'>Chưa có thông báo 🤔</div>}
				{notifications?.map((notification) => (
					<div className='border-b border-gray-700' key={notification._id}>
						<div className='flex gap-2 p-4'>
							{notification.type === "follow" && <FaUser className='w-7 h-7 text-primary' />}
							{notification.type === "like" && <FaHeart className='w-7 h-7 text-red-500' />}
							{notification.type==='moderation'?<div><strong>PawSpace</strong><p>{notification.message}</p><small>{relativeTime(notification.createdAt,now)}</small></div>:notification.from&&<><Link to={notification.post?`/posts/${notification.post}`:`/profile/${notification.from.username}`}>
								<div className='avatar'>
									<div className='w-8 rounded-full'>
										<img src={notification.from.profileImg || "/avatar-placeholder.png"} />
									</div>
								</div>
								<div className='flex gap-1'>
									<span className='font-bold'>@{notification.from.username}</span>{" "}
									{notification.type === "followRequest" ? "đã gửi yêu cầu theo dõi" : notification.type === "followAccepted" ? "đã chấp nhận yêu cầu theo dõi" : notification.type === "follow" ? "đã theo dõi bạn" : notification.type==="comment"?"đã bình luận bài viết của bạn":"đã thích bài viết của bạn"}
								</div>
							<small className="notice-time">{relativeTime(notification.createdAt,now)}</small></Link>{notification.type==='followRequest'&&me?.followRequests?.includes(notification.from._id)&&[true,false].map(accept=><button key={String(accept)} onClick={async()=>{const r=await apiFetch(`/api/users/requests/${notification.from._id}`,{method:"POST",body:JSON.stringify({accept})});if(r.ok){toast.success("Đã xử lý");queryClient.invalidateQueries({queryKey:["authUser"]});}else toast.error("Yêu cầu không còn khả dụng")}}>{accept?"Chấp nhận":"Từ chối"}</button>)}</>}
						</div>
					</div>
				))}
			</div>
		</>
	);
};
export default NotificationPage;
