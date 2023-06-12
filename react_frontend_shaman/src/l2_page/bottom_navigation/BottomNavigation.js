import { Component, createRef } from 'react';
import styles from "./BottomNavigation.module.css"
import { AiOutlineHome } from "react-icons/ai";
import { RiFileEditLine } from "react-icons/ri";
import { MdOutlineOndemandVideo } from "react-icons/md";
import { TbDeviceDesktopAnalytics } from "react-icons/tb";
import { HiOutlineBookOpen } from "react-icons/hi";

export class BottomNavigation extends Component {

    constructor(props) {
        super(props);

        this.navigation_tabs = [
            createRef(),
            createRef(),
            createRef(),
            createRef(),
            createRef()
        ];
        this.last_active_tab = null;
        this.style_bottom_tab= {
            active_tab: { color: 'rgb(167, 18, 18)' },
            inactive_tab: { color: 'rgb(134, 134, 134)' }
        };
    }

    tabSwitch(idx_tab) {
        // Deactivcate last active tab
        if (this.last_active_tab !== null && this.navigation_tabs[this.last_active_tab].current !== null) {
            this.navigation_tabs[this.last_active_tab].current.style.color = this.style_bottom_tab.inactive_tab.color;
        }
        // Activate passed tab index
        this.navigation_tabs[idx_tab].current.style.color = this.style_bottom_tab.active_tab.color;
        // Update last index
        this.last_active_tab = idx_tab;
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.bottom_nav} fixed="bottom">
                        <div className="row">
                            {this.props.app_features_data.tests_available
                                ? <>
                                    <div className="col text-center" ref={this.navigation_tabs[0]}>
                                        <div onClick={() => this.props.tabSwitchL2Page(0)}>
                                            <AiOutlineHome className={styles.icons}></AiOutlineHome>
                                            <div className={styles.icons_name}>Home</div>
                                        </div>
                                    </div>
                                    <div className="col text-center" ref={this.navigation_tabs[1]} style={this.style_bottom_tab.inactive_tab}>
                                        <div onClick={() => this.props.tabSwitchL2Page(1)}>
                                            <RiFileEditLine className={styles.icons} ></RiFileEditLine>
                                            <div className={styles.icons_name} >Tests</div>
                                        </div>
                                    </div>
                                </>
                                : null
                            }
                            {this.props.app_features_data.ft_allow_e_library > 0
                                ? <div className="col text-center" ref={this.navigation_tabs[2]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(2)}>
                                        <HiOutlineBookOpen className={styles.icons}></HiOutlineBookOpen>
                                        <div className={styles.icons_name}>E-Library</div>
                                    </div>
                                </div>
                                : null
                            }
                            {this.props.app_features_data.video_course_ids && this.props.app_features_data.video_course_ids.length > 0
                                ? <div className="col text-center" ref={this.navigation_tabs[3]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(3)}>
                                        <MdOutlineOndemandVideo className={styles.icons}></MdOutlineOndemandVideo>
                                        <div className={styles.icons_name}>Videos</div>
                                    </div>
                                </div>
                                : null
                            }
                            {this.props.app_features_data.ft_allow_live_classes
                                ? <div className="col text-center" ref={this.navigation_tabs[4]} style={this.style_bottom_tab.inactive_tab}>
                                    <div onClick={() => this.props.tabSwitchL2Page(4)}>
                                        <TbDeviceDesktopAnalytics className={styles.icons}></TbDeviceDesktopAnalytics>
                                        <div className={styles.icons_name}>Live</div>
                                    </div>
                                </div>
                                : null
                            }
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default BottomNavigation