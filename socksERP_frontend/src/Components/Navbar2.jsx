import React, { useState, useEffect, useContext } from "react";
import { Moon, Sun } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { IoIosNotifications } from "react-icons/io";
import { roleMapping } from "../utils/roleMapping";
import { NavLink } from "react-router-dom";
import { notification } from "antd";
import { AppContext } from "../context/AppContextProvider";
import io from "socket.io-client";
import profile from "../assets/images/placeholder-icon.png";
import { useLocation } from "react-router-dom";
import { useQueryClient, useMutation } from "react-query";
import LanguageOption from "../utils/language-dropdown";
import { useTranslation } from "react-i18next";
import i18next from "i18next";
import useAxiosInstance from "../lib/useAxiosInstance";

function Navbar2() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const axiosInstance = useAxiosInstance();

  const { isOpen, themes, setThemes } = useContext(AppContext);
  const [showNotificationWindow, setShowNotificationWindow] = useState(false);
  const [photoUrl, setPhotoUrl] = useState();
  // user data
  const userString = localStorage.getItem("user");
  const user = JSON.parse(userString);

  // FOR UNREAD MESSAGE
  const [seeAllLink, setSeeAllLink] = useState("var(--dark-color)");
  const [showNotificationDot, setShowNotificationDot] = useState(false);

  useEffect(() => {
    const socket = io(process.env.REACT_APP_API_URL, {
      transports: ["websocket", "polling", "flashsocket"],
    });

    socket.on(user?._id, (data) => {
      notification.open({
        placement: "top",
        message: data.title + " Notification",
        description:
          data?.content.charAt(0).toUpperCase() + data?.content.slice(1),
        duration: 400,
        icon: <IoIosNotifications color="#004877" />,
      });
      setShowNotificationDot(true);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      const notificationIcon = document.querySelector(".notification-icon");
      const isNotificationIconClicked =
        notificationIcon && notificationIcon.contains(event.target);

      if (isNotificationIconClicked) {
        setShowNotificationWindow((prevState) => !prevState); // toggle notification window
      } else {
        const notificationWindow = document.querySelector(
          ".notification-window"
        );
        const isNotificationWindowClicked =
          notificationWindow && notificationWindow.contains(event.target);

        if (!isNotificationWindowClicked) {
          setShowNotificationWindow(false);
        }
      }
    };

    window.addEventListener("click", handleOutsideClick);

    return () => {
      window.removeEventListener("click", handleOutsideClick);
    };
  }, []);

  useEffect(() => {
    const fetchProfileImage = async () => {
      try {
        const response = await axiosInstance.get(
          `api/clients/info/getProfileImage/${user?._id}`
        );
        const url = response?.data?.data?.profileImageLink?.publicUrl;
        setPhotoUrl(url);
      } catch (error) {
        console.error("Error fetching profile image:", error);
      }
    };

    fetchProfileImage();
  }, []);

  // USER PROFILE DROPDOWN
  const [showTooltip, setShowTooltip] = useState(false);

  // Toggle tooltip directly when clicking user profile icon
  const toggleTooltipDirectly = () => {
    setShowTooltip((prevShowTooltip) => !prevShowTooltip);
  };

  // Function to close the tooltip
  const closeTooltip = () => {
    setShowTooltip(false);
  };

  const handleOutsideClick = (event) => {
    if (event.target && !event.target.closest(".tooltip-container")) {
      closeTooltip();
    }
  };

  useEffect(() => {
    document.addEventListener("mousedown", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  const markAllReadMutation = useMutation(
    async () => {
      await axiosInstance.post("/api/notification/markAsReadAll");
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries("notifications");
        setSeeAllLink("var(--stat-text)");
        setShowNotificationDot(false);
      },
    }
  );
  // Change Navbar Background Color On Scrolling
  const [navBg, setNavBg] = useState(false);
  const changeNavBg = () => {
    if (window.scrollY >= 10) {
      setNavBg(true);
    } else {
      setNavBg(false);
    }
  };
  window.addEventListener("scroll", changeNavBg);

  const handleClick = (value) => {
    localStorage.setItem("selectedLanguage", value);
    i18next.changeLanguage(value);
  };

  const toggleTheme = () => {
    const newThemes = themes === "darkMode" ? "lightMode" : "darkMode";
    setThemes(newThemes);
    // Save theme preference to local storage
    localStorage.setItem("themes", newThemes);
  };

  return (
    <>
      {/* {isLoggedIn && ( */}

      <nav className="bg-white/10 h-[4.5rem] backdrop-blur-md border border-white/20 rounded-lg mx-4 my-2 px-6 py-3 flex items-center justify-end shadow-lg nav">
        {/* Left side - Logo */}
        {/* <div className="logo">
          <img src={Logo} alt="Logo" />
        </div> */}

        {/* Right side - Controls with rounded sidebar container styling */}
        <div className="bg-slate-700/80 backdrop-blur-sm rounded-[2rem] px-4 py-2 flex items-center space-x-3 shadow-md h-[3rem]">
          {/* Theme toggle button */}

          {/* <div
            className="relative w-12 h-12 cursor-pointer"
            onClick={toggleTheme}
          >
            <AnimatePresence mode="wait" initial={false}>
              {themes === "darkMode" ? (
                <motion.div
                  key="moon"
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: 90, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0 flex items-center justify-center text-white"
                >
                  <Moon size={26} />
                </motion.div>
              ) : (
                <motion.div
                  key="sun"
                  initial={{ rotate: 90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  exit={{ rotate: -90, opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0 flex items-center justify-center text-yellow-400"
                >
                  <Sun size={26} />
                </motion.div>
              )}
            </AnimatePresence>
          </div> */}

          {/* Divider */}
          {/* <div className="w-px h-5 bg-slate-400/50"></div> */}

          {/* Profile dropdown */}
          <div className="nav-right-item user-profile">
            <div className="nav-right-item user-profile">
              <div className="tooltip-container">
                <img
                  src={photoUrl || profile}
                  alt="User"
                  style={{ height: "30px", width: "30px" }}
                  onClick={toggleTooltipDirectly}
                />
                {showTooltip && (
                  <div className="tooltip1 backdrop-blur-3xl bg-gradient-to-br from-blue-50 via-yellow-100/10 to-emerald-50 bg-gray-300 shadow-lg">
                    <div className="flex flex-col justify-center items-center mb-3">
                      <img src={photoUrl || profile} alt="user profile" className="w-10 h-10 rounded-full" />
                      <div className="user-name">
                        <span className="username font-semibold block">
                          {user?.fullName}
                        </span>
                        <span className="text-xs text-gray-500">
                          {roleMapping[user?.role] || user?.role}
                        </span>
                      </div>
                      
                    </div>
                    <div className="flex flex-col space-y-2">
                      {/* <NavLink to="/settings/profile" onClick={closeTooltip} className="flex items-center hover:text-blue-600">
                          <span className="text-md">{t("View Profile")}</span>
                      </NavLink> */}
                      <NavLink to="/settings" onClick={closeTooltip} className="hover:text-blue-600">
                        <span className="mr-1 text-md">{t("Settings")}</span>
                      </NavLink>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}

export default Navbar2;
