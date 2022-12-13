import { Component, createRef } from 'react';
import styles from "./BottomNavigation.module.css"
import { AiOutlineHome } from "react-icons/ai";
import { RiFileEditLine } from "react-icons/ri";

export class BottomNavigation extends Component {

    constructor(props) {
        super(props);

        this.navigation_tabs = [
            createRef(),
            createRef()
        ]
        this.last_active_tab = 0;
    }

    tabSwitch(idx_tab) {
        // Deactivcate last active tab
        this.navigation_tabs[this.last_active_tab].current.style.color = 'rgb(134, 134, 134)';
        // Activate passed tab index
        this.navigation_tabs[idx_tab].current.style.color = 'rgb(167, 18, 18)';
        // Update last index
        this.last_active_tab = idx_tab;
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className={styles.bottom_nav} fixed="bottom">
                        <div className="row">
                            <div className="col-6 text-center" ref={this.navigation_tabs[0]} style={{ color: 'rgb(167, 18, 18)' }}>
                                <div onClick={() => this.props.tabSwitchL2Page(0)}>
                                    <AiOutlineHome className={styles.icons}></AiOutlineHome>
                                    <div className={styles.icons_name}> Home </div>
                                </div>
                            </div>
                            <div className="col-6 text-center" ref={this.navigation_tabs[1]} style={{ color: 'rgb(134, 134, 134)' }}>
                                <div onClick={() => this.props.tabSwitchL2Page(1)}>
                                    <RiFileEditLine className={styles.icons} ></RiFileEditLine>
                                    <div className={styles.icons_name} > Tests </div>
                                </div>
                            </div>
                        </div>
                    </div >
                </div>
            </div>
        )
    }
}

export default BottomNavigation