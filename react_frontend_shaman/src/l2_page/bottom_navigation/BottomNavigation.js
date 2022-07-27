import { Component } from 'react';
import styles from "./BottomNavigation.module.css"
import { AiOutlineHome } from "react-icons/ai";
import { RiFileEditLine } from "react-icons/ri";
import { Navbar } from 'react-bootstrap';

export class BottomNavigation extends Component {

    openFunctionality = () => {
        alert("test page yet to be implemented");
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Navbar className={`row ${styles.bottom_nav}`} fixed="bottom" expand="lg" variant="light" bg="light">
                        <div className="col-6 text-center">
                            <AiOutlineHome  style={{color:'rgb(167, 18, 18)'}} className={styles.icons}></AiOutlineHome>
                            <div style={{color:'rgb(167, 18, 18)'}} className={`${styles.icons_name}`}> Home </div>
                        </div>
                        <div className="col-6 text-center">
                            <RiFileEditLine className={styles.icons} onClick={() => this.openFunctionality()}></RiFileEditLine>
                            <div className={`${styles.icons_name}`} onClick={() => this.openFunctionality()}> Tests </div>
                        </div>
                    </Navbar>
                </div>
            </div>
        )
    }
}

export default BottomNavigation