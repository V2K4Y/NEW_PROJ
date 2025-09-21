import { slide as Menu } from 'react-burger-menu';
import './L2Sidebar.css';
import { GiHamburgerMenu } from 'react-icons/gi';
import { egAPICall, BASE_URL, isAppUpdatedToLatestVersion, isIosMwebOpened, isAppleUserLoggedInAsGuest} from '../../Constant';
import { useTranslation } from "react-i18next";
import { useEffect, useState } from 'react';
import { getSidebarConfig } from './getSidebarConfig';

const SidebarItem = ({ icon: Icon, text, onClick, badge }) => (
    <div className="sidebar_pannel_container" style={badge ? { justifyContent: "space-between" } : {}} onClick={onClick}>
        <div className="d-flex w-100">
            <div className="sidebar_icons"><Icon /></div>
            <div className="sidebar_text">{text}</div>
        </div>
        {badge && (
            <div className="classroom_assistance_schedule_test_count">
                <span>{badge}</span>
            </div>
        )}
    </div>
);

export default function SidebarMenu({ state, handlers }) {
    const {t, i18n} = useTranslation();
    const [ca_schedule_test_count, setCaScheduleTestCount] = useState(0);

    const {user_data, app_features_data, app_data, show_sidebar_menu} = state;
    const {onOpen, onClose, logoutFunctionality, showLoginModalAndHideL2Modal} = handlers;

    const sidebar_config = getSidebarConfig(t, state, ca_schedule_test_count, handlers);

    useEffect(() => {
        const getClassroomAssitanceScheduledTestsCount = async () => {
            // Function to get the scheduled exams count.
            let now = new Date();
            let period = now.toLocaleDateString('en-IN', { month: '2-digit', year: 'numeric' });
            period = period.replace('/', ':');
            let opt_req_parameters = {
                data: JSON.stringify({
                    'period': period
                }),
                method: 'POST'
            }
            // API call for scheduled exams(Classroom Assistance).
            let url = '/api/v1/classroomAssistance';
            let resp = await egAPICall(url, null, null, opt_req_parameters);
            if (resp.status) {
                // Filter the active exams.
                let active_classroom_assistance_schedule_data = resp.result.data.filter(data => new Date(data.sch_end) >= new Date());
                // Update the count.
                setCaScheduleTestCount(active_classroom_assistance_schedule_data.length);
            }
        }
        if (app_features_data.active_classroom_assistant && user_data.email !== null) {
            getClassroomAssitanceScheduledTestsCount();
        }
    }, [app_features_data, user_data]);

    return (
        <>
            {/* Show red dot indicator over emnu icon if any class is schedule */}
            {ca_schedule_test_count
                ? <div className="class_schedule_indicator p-0"></div>
                : null
            }
            <Menu
                className="col-12"
                customBurgerIcon={<GiHamburgerMenu />}
                customCrossIcon={false}
                isOpen={show_sidebar_menu}
                onOpen={onOpen}
                onClose={onClose}
                right={i18n.language === "ar"}
            >
                {/* Profile Section */}
                <div className="sidebar_pannel_container sidebar_top_container">
                    <div className="ratio-1x1 ratio" style={{ width: "25%" }}>
                        <img
                            src={`${BASE_URL}/${user_data.profile_image !== null ? user_data.profile_image : "static/images/user_profile.png"}`}
                            className="sidebar_profile_img rounded-circle"
                            alt="profile_img"
                        />
                    </div>
                    {/* If user is logged in, then show the user name else show the option for login/singup */}
                    {/* We will logout if apple user is logged in as guest and opted for login */}
                    {user_data.email !== null 
                        ? <div className="sidebar_top_text">{user_data.name}</div>
                        : <div
                            className="sidebar_top_text"
                            onClick={() =>
                                isAppleUserLoggedInAsGuest()
                                    ? logoutFunctionality()
                                    : showLoginModalAndHideL2Modal()
                            }
                        >
                            {t('courses.sidebar.login')} | {t('courses.sidebar.signup')}
                        </div>
                    }
                </div>

                <div className="sidebar_hr_line">.</div>

                {/* Sidebar Items */}
                <div className="overflow-auto" style={{ flexGrow: 1 }}>
                    {sidebar_config
                        .filter((item) => item.condition)
                        .map((item, idx) => (
                            <SidebarItem key={idx} icon={item.icon} text={item.label} onClick={item.action} badge={item.badge}
                            />
                        ))}
                </div>

                {/* Footer */}
                {isAppUpdatedToLatestVersion(4.3) && app_data.app_logo !== null &&app_data.app_name !== null
                    ? <div className="d-flex justify-content-center">
                        <div
                            className="d-flex flex-column justify-content-center align-items-center"
                            style={{ flexShrink: 0, marginBottom: "0.2em", width: isIosMwebOpened() ? "8.5em" : "" }}
                        >
                            <div style={{ height: "2.5em", maxWidth: "100%", width: !isIosMwebOpened() ? "2.5em" : "" }}>
                                <img src={app_data.app_logo} alt="app_logo" loading="lazy" style={{ width: "100%", height: "100%" }} />
                            </div>
                            <div style={{ color: "rgba(255, 255, 255, 0.5)", fontWeight: "500", fontSize: "0.55em" }}>
                                {app_data.app_name}
                            </div>
                        </div>
                    </div>
                    : null
                }
            </Menu>
        </>
    )
}