import { Component, createRef } from 'react';
import { Container, Navbar } from 'react-bootstrap';
import { RiArrowDownSLine } from "react-icons/ri";
import Coi from '../course_of_interest/Coi'
export class HeaderL2 extends Component {

    constructor(props) {
        super(props)
        this.coi_ref = createRef();
    }

    openCoiPage() {
        this.coi_ref.current.handleModal();
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Navbar>
                        <Container>
                            <Navbar.Brand> Header <RiArrowDownSLine onClick={() => this.openCoiPage()}></RiArrowDownSLine></Navbar.Brand>
                        </Container>
                    </Navbar>
                    <Coi ref={this.coi_ref}></Coi>
                </div>
            </div>
        )
    }
}

export default HeaderL2


